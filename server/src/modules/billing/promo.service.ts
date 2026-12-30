import type { Prisma, PromoCode } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { isUniqueViolation } from '../../lib/prisma-errors.js';
import { DAY } from '../../lib/time.js';
import { FREE_PLAN } from '../subscriptions/plans.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { CreatePromoInput, UpdatePromoInput } from './billing.schemas.js';
import { lockUser } from './lock-user.js';

export const SIGNUP_GIFT_WINDOW_DAYS = 30;

type PromoReason =
  'NOT_FOUND' | 'ENDED' | 'USED_UP' | 'ALREADY_USED' | 'WRONG_PLAN' | 'WRONG_KIND' | 'NOT_ELIGIBLE';

const invalid = (reason: PromoReason) =>
  new AppError('PROMO_INVALID', 'This code cannot be used', { reason });

const normalize = (code: string) => code.trim().toUpperCase();

export function createPromoService(db: Database, subscriptions: SubscriptionService) {
  /** `lock` holds the code's row, so the last use cannot be taken twice. */
  async function usable(
    tx: Prisma.TransactionClient,
    input: { code: string; userId: string; lock: boolean },
  ): Promise<PromoCode> {
    const code = normalize(input.code);
    if (input.lock)
      await tx.$executeRaw`SELECT 1 FROM "PromoCode" WHERE "code" = ${code} FOR UPDATE`;
    const promo = await tx.promoCode.findUnique({
      where: { code },
      include: { _count: { select: { redemptions: true } } },
    });
    const now = new Date();
    if (!promo?.active || (promo.startsAt && promo.startsAt > now)) throw invalid('NOT_FOUND');
    if (promo.endsAt && promo.endsAt <= now) throw invalid('ENDED');
    const used = await tx.promoRedemption.count({
      where: { promoCodeId: promo.id, userId: input.userId },
    });
    if (used) throw invalid('ALREADY_USED');
    if (promo.maxUses !== null && promo._count.redemptions >= promo.maxUses)
      throw invalid('USED_UP');
    return promo;
  }

  async function discount(
    tx: Prisma.TransactionClient,
    input: { code: string; userId: string; planCode: string; lock: boolean },
  ) {
    const promo = await usable(tx, input);
    if (promo.kind === 'SIGNUP_GIFT') throw invalid('WRONG_KIND');
    if (promo.planCode && promo.planCode !== input.planCode) throw invalid('WRONG_PLAN');
    return promo;
  }

  async function redeemGift(userId: string, code: string) {
    await db.$transaction(async (tx) => {
      const user = await lockUser(tx, userId);
      const promo = await usable(tx, { code, userId, lock: true });
      if (promo.kind !== 'SIGNUP_GIFT' || !promo.planCode || !promo.days)
        throw invalid('WRONG_KIND');
      const paidBefore = await tx.subscription.count({
        where: { userId, source: { not: 'TRIAL' } },
      });
      const giftBefore = await tx.promoRedemption.count({
        where: { userId, promoCode: { kind: 'SIGNUP_GIFT' } },
      });
      const age = Date.now() - user.createdAt.getTime();
      if (age > SIGNUP_GIFT_WINDOW_DAYS * DAY || paidBefore || giftBefore || user.role === 'ADMIN')
        throw invalid('NOT_ELIGIBLE');
      await tx.promoRedemption.create({ data: { promoCodeId: promo.id, userId } });
      await subscriptions.activate(
        userId,
        { planCode: promo.planCode, days: promo.days, interval: null, source: 'GIFT' },
        tx,
      );
    });
    return subscriptions.current(userId);
  }

  async function list() {
    const [codes, given] = await Promise.all([
      db.promoCode.findMany({
        include: { _count: { select: { redemptions: true, orders: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      db.subscriptionOrder.groupBy({
        by: ['promoCodeId'],
        where: { status: 'APPROVED', promoCodeId: { not: null } },
        _sum: { discount: true },
      }),
    ]);
    const discounted = new Map(given.map((row) => [row.promoCodeId, row._sum.discount ?? 0]));
    return {
      codes: codes.map(({ _count, ...promo }) => ({
        id: promo.id,
        code: promo.code,
        kind: promo.kind,
        value: promo.value,
        planCode: promo.planCode,
        days: promo.days,
        startsAt: promo.startsAt?.toISOString() ?? null,
        endsAt: promo.endsAt?.toISOString() ?? null,
        maxUses: promo.maxUses,
        active: promo.active,
        note: promo.note,
        uses: _count.redemptions,
        discounted: discounted.get(promo.id) ?? 0,
        deletable: _count.redemptions + _count.orders === 0,
        createdAt: promo.createdAt.toISOString(),
      })),
    };
  }

  function assertShape(promo: Omit<PromoCode, 'createdAt' | 'updatedAt' | 'id'>) {
    const fail = (field: string, message: string) => {
      throw new AppError('VALIDATION_FAILED', message, { field });
    };
    if (promo.kind === 'SIGNUP_GIFT') {
      if (!promo.planCode || promo.planCode === FREE_PLAN)
        fail('planCode', 'A gift needs a paid plan');
      if (!promo.days) fail('days', 'A gift needs a number of days');
      if (promo.value) fail('value', 'A gift has no discount');
    } else {
      if (promo.value < 1) fail('value', 'Enter the discount');
      if (promo.kind === 'DISCOUNT_PERCENT' && promo.value > 100)
        fail('value', 'A percentage is 100 at most');
      if (promo.days) fail('days', 'A discount has no days');
    }
    if (promo.startsAt && promo.endsAt && promo.endsAt <= promo.startsAt)
      fail('endsAt', 'The end is after the start');
  }

  async function assertPlan(tx: Prisma.TransactionClient, code: string | null) {
    if (code && !(await tx.plan.findUnique({ where: { code } })))
      throw new AppError('NOT_FOUND', 'Plan not found');
  }

  async function create(actorId: string, input: CreatePromoInput) {
    const data = {
      code: normalize(input.code),
      kind: input.kind,
      value: input.value,
      planCode: input.planCode,
      days: input.days,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      maxUses: input.maxUses,
      active: input.active,
      note: input.note,
    };
    assertShape(data);
    try {
      await db.$transaction(async (tx) => {
        await assertPlan(tx, data.planCode);
        await tx.promoCode.create({ data });
        await tx.auditLog.create({
          data: { actorId, action: 'promo.create', details: { code: data.code, kind: data.kind } },
        });
      });
    } catch (error) {
      if (isUniqueViolation(error))
        throw new AppError('CONFLICT', 'This code already exists', { field: 'code' });
      throw error;
    }
    return list();
  }

  async function update(actorId: string, id: string, input: UpdatePromoInput) {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "PromoCode" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const before = await tx.promoCode.findUnique({
        where: { id },
        include: { _count: { select: { redemptions: true } } },
      });
      if (!before) throw new AppError('NOT_FOUND', 'Code not found');
      const changesTerms =
        (input.value !== undefined && input.value !== before.value) ||
        (input.days !== undefined && input.days !== before.days) ||
        (input.planCode !== undefined && input.planCode !== before.planCode);
      if (before._count.redemptions && changesTerms)
        throw new AppError('CONFLICT', 'People already used this code, so its value is fixed', {
          reason: 'PROMO_USED',
        });
      await assertPlan(tx, input.planCode ?? null);
      const after = await tx.promoCode.update({
        where: { id },
        data: {
          ...input,
          ...(input.startsAt !== undefined && {
            startsAt: input.startsAt ? new Date(input.startsAt) : null,
          }),
          ...(input.endsAt !== undefined && {
            endsAt: input.endsAt ? new Date(input.endsAt) : null,
          }),
        },
      });
      assertShape(after);
      await tx.auditLog.create({
        data: { actorId, action: 'promo.update', details: { code: after.code, changes: input } },
      });
    });
    return list();
  }

  async function remove(actorId: string, id: string) {
    await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "PromoCode" WHERE "id" = ${id}::uuid FOR UPDATE`;
      const promo = await tx.promoCode.findUnique({
        where: { id },
        include: { _count: { select: { redemptions: true, orders: true } } },
      });
      if (!promo) throw new AppError('NOT_FOUND', 'Code not found');
      if (promo._count.redemptions + promo._count.orders)
        throw new AppError('CONFLICT', 'This code was used. Turn it off instead', {
          reason: 'PROMO_USED',
        });
      await tx.promoCode.delete({ where: { id } });
      await tx.auditLog.create({
        data: { actorId, action: 'promo.delete', details: { code: promo.code } },
      });
    });
    return list();
  }

  return { discount, redeemGift, list, create, update, remove };
}

export type PromoService = ReturnType<typeof createPromoService>;
