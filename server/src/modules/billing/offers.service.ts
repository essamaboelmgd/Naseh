import type { Offer, Prisma, User } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { FREE_PLAN } from '../subscriptions/plans.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { FOUNDER_LIMIT } from '../waitlist/waitlist.service.js';
import type { CreateOfferInput, UpdateOfferInput } from './billing.schemas.js';
import { lockUser } from './lock-user.js';

export function createOfferService(db: Database, subscriptions: SubscriptionService) {
  const running = (now: Date): Prisma.OfferWhereInput => ({
    active: true,
    startsAt: { lte: now },
    endsAt: { gt: now },
  });

  /** The place on the waitlist this account may use, matched on a phone or email it proved. */
  const founderEntry = (tx: Prisma.TransactionClient, user: User, offerId: string) => {
    const same = [
      ...(user.phone && user.phoneVerifiedAt ? [{ phone: user.phone }] : []),
      ...(user.email && user.emailVerifiedAt ? [{ email: user.email }] : []),
    ];
    if (!same.length) return null;
    return tx.waitlistEntry.findFirst({
      where: {
        position: { lte: FOUNDER_LIMIT },
        OR: same,
        offerClaims: { none: { offerId } },
      },
      orderBy: { position: 'asc' },
    });
  };

  /** Whether the person is in the audience, and the waitlist place it uses up if any. */
  async function match(tx: Prisma.TransactionClient, offer: Offer, user: User) {
    if (offer.audience === 'ALL_FREE') return { entryId: null };
    if (offer.audience === 'FOUNDERS') {
      const entry = await founderEntry(tx, user, offer.id);
      return entry && { entryId: entry.id };
    }
    const isNew = user.createdAt >= offer.startsAt;
    if (offer.audience !== 'NEVER_RECORDED' && isNew) return { entryId: null };
    if (offer.audience === 'NEW_ACCOUNTS') return null;
    const recorded = await tx.transaction.count({ where: { userId: user.id }, take: 1 });
    return recorded ? null : { entryId: null };
  }

  async function canTake(tx: Prisma.TransactionClient, user: User) {
    if (user.role === 'ADMIN' || user.demoExpiresAt) return false;
    return (await subscriptions.current(user.id, tx)).planCode === FREE_PLAN;
  }

  async function available(userId: string) {
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await canTake(db, user))) return { offer: null };
    const offers = await db.offer.findMany({
      where: { ...running(new Date()), claims: { none: { userId } } },
      include: { plan: { select: { name: true, nameEn: true } } },
      orderBy: { days: 'desc' },
    });
    for (const offer of offers) {
      if (!(await match(db, offer, user))) continue;
      return {
        offer: {
          id: offer.id,
          message: offer.message,
          planName: offer.plan.name,
          planNameEn: offer.plan.nameEn,
          days: offer.days,
          endsAt: offer.endsAt.toISOString(),
        },
      };
    }
    return { offer: null };
  }

  async function claim(userId: string, offerId: string) {
    await db.$transaction(async (tx) => {
      const user = await lockUser(tx, userId);
      await tx.$executeRaw`SELECT 1 FROM "Offer" WHERE "id" = ${offerId}::uuid FOR UPDATE`;
      const offer = await tx.offer.findFirst({
        where: { id: offerId, ...running(new Date()), claims: { none: { userId } } },
      });
      const matched = offer && (await canTake(tx, user)) ? await match(tx, offer, user) : null;
      if (!offer || !matched)
        throw new AppError('CONFLICT', 'This offer is not available to you', {
          reason: 'OFFER_UNAVAILABLE',
        });
      await tx.offerClaim.create({
        data: { offerId, userId, waitlistEntryId: matched.entryId },
      });
      await subscriptions.activate(
        userId,
        { planCode: offer.planCode, days: offer.days, interval: null, source: 'GIFT' },
        tx,
      );
    });
    return subscriptions.current(userId);
  }

  async function list() {
    const offers = await db.offer.findMany({
      include: { _count: { select: { claims: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return {
      offers: offers.map(({ _count, ...offer }) => ({
        id: offer.id,
        name: offer.name,
        message: offer.message,
        audience: offer.audience,
        planCode: offer.planCode,
        days: offer.days,
        startsAt: offer.startsAt.toISOString(),
        endsAt: offer.endsAt.toISOString(),
        active: offer.active,
        claims: _count.claims,
        createdAt: offer.createdAt.toISOString(),
      })),
    };
  }

  function assertShape(offer: Pick<Offer, 'planCode' | 'startsAt' | 'endsAt'>) {
    if (offer.planCode === FREE_PLAN)
      throw new AppError('VALIDATION_FAILED', 'Choose a paid plan', { field: 'planCode' });
    if (offer.endsAt <= offer.startsAt)
      throw new AppError('VALIDATION_FAILED', 'The end is after the start', { field: 'endsAt' });
  }

  async function save(
    actorId: string,
    action: 'offer.create' | 'offer.update',
    work: (tx: Prisma.TransactionClient) => Promise<Offer>,
  ) {
    await db.$transaction(async (tx) => {
      const offer = await work(tx);
      assertShape(offer);
      await tx.auditLog.create({
        data: {
          actorId,
          action,
          details: { offerId: offer.id, name: offer.name, active: offer.active, days: offer.days },
        },
      });
    });
    return list();
  }

  async function assertPlan(tx: Prisma.TransactionClient, code: string | undefined) {
    if (code && !(await tx.plan.findUnique({ where: { code } })))
      throw new AppError('NOT_FOUND', 'Plan not found');
  }

  const create = (actorId: string, input: CreateOfferInput) =>
    save(actorId, 'offer.create', async (tx) => {
      await assertPlan(tx, input.planCode);
      return tx.offer.create({
        data: { ...input, startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) },
      });
    });

  const update = (actorId: string, id: string, input: UpdateOfferInput) =>
    save(actorId, 'offer.update', async (tx) => {
      if (!(await tx.offer.findUnique({ where: { id } })))
        throw new AppError('NOT_FOUND', 'Offer not found');
      await assertPlan(tx, input.planCode);
      const { startsAt, endsAt, ...rest } = input;
      return tx.offer.update({
        where: { id },
        data: {
          ...rest,
          ...(startsAt && { startsAt: new Date(startsAt) }),
          ...(endsAt && { endsAt: new Date(endsAt) }),
        },
      });
    });

  async function remove(actorId: string, id: string) {
    await db.$transaction(async (tx) => {
      const offer = await tx.offer.findUnique({
        where: { id },
        include: { _count: { select: { claims: true } } },
      });
      if (!offer) throw new AppError('NOT_FOUND', 'Offer not found');
      if (offer._count.claims)
        throw new AppError('CONFLICT', 'People took this offer. Turn it off instead', {
          reason: 'OFFER_USED',
        });
      await tx.offer.delete({ where: { id } });
      await tx.auditLog.create({
        data: { actorId, action: 'offer.delete', details: { name: offer.name } },
      });
    });
    return list();
  }

  return { available, claim, list, create, update, remove };
}

export type OfferService = ReturnType<typeof createOfferService>;
