import { createHash, randomBytes } from 'node:crypto';
import type { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { divRound, toNumber } from '../../lib/money.js';
import { periodContaining } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { createFamilyBody, updateFamilyBody } from './family.schemas.js';

const INVITE_LIFETIME = 24 * 60 * 60 * 1000;
const hash = (code: string) => createHash('sha256').update(code).digest('hex');
const missing = () => new AppError('NOT_FOUND', 'Family not found');
const conflict = (message: string) => new AppError('CONFLICT', message);

export function createFamilyService(db: Database, subscriptions: SubscriptionService) {
  async function get(userId: string) {
    const membership = await db.familyMember.findUnique({
      where: { userId },
      include: {
        family: {
          include: {
            members: { include: { user: { select: { name: true } } } },
            invitations: { where: { expiresAt: { gt: new Date() } }, select: { expiresAt: true } },
          },
        },
      },
    });
    if (!membership) return { family: null };
    const family = membership.family;
    const { start, end } = periodContaining(new Date());
    const shared = family.members.filter((member) => member.shareSpending);
    const rows = shared.length
      ? await db.transaction.findMany({
          where: {
            userId: { in: shared.map((member) => member.userId) },
            type: { in: ['EXPENSE', 'REFUND'] },
            excludeFromStats: false,
            account: { currency: family.currency },
            occurredAt: { gte: start, lt: end, lte: new Date() },
          },
          select: {
            id: true,
            userId: true,
            title: true,
            type: true,
            amount: true,
            occurredAt: true,
          },
          orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        })
      : [];
    const totals = new Map<string, bigint>();
    for (const row of rows) {
      totals.set(
        row.userId,
        (totals.get(row.userId) ?? 0n) + (row.type === 'REFUND' ? -row.amount : row.amount),
      );
    }
    const spent = [...totals.values()].reduce((sum, amount) => sum + amount, 0n);
    const memberIds = new Map(family.members.map((member) => [member.userId, member.id]));
    const { limits } = await subscriptions.current(family.ownerId);
    return {
      family: {
        id: family.id,
        name: family.name,
        budget: toNumber(family.budget),
        currency: family.currency,
        spent: toNumber(spent),
        remaining: toNumber(family.budget - spent),
        percent: Number(divRound(spent * 100n, family.budget)),
        owner: family.ownerId === userId,
        shareSpending: membership.shareSpending,
        memberLimit: limits.familyMembers,
        inviteExpiresAt:
          family.ownerId === userId
            ? (family.invitations[0]?.expiresAt.toISOString() ?? null)
            : null,
        members: family.members.map((member) => {
          const amount = totals.get(member.userId) ?? 0n;
          const share = spent > 0n && amount > 0n ? divRound(amount * 100n, spent) : 0n;
          return {
            id: member.id,
            name: member.user.name ?? 'عضو',
            owner: member.userId === family.ownerId,
            isMe: member.userId === userId,
            shareSpending: member.shareSpending,
            spent: toNumber(amount),
            sharePercent: Number(share > 100n ? 100n : share),
          };
        }),
        recent: rows.slice(0, 20).flatMap((row) => {
          const memberId = memberIds.get(row.userId);
          if (!memberId) return [];
          return [
            {
              id: row.id,
              memberId,
              title: row.title,
              type: row.type,
              amount: toNumber(row.amount),
              occurredAt: row.occurredAt.toISOString(),
            },
          ];
        }),
      },
    };
  }

  async function create(userId: string, input: z.output<typeof createFamilyBody>) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      if (await tx.familyMember.findUnique({ where: { userId } }))
        throw conflict('Already in a family');
      await tx.family.create({
        data: {
          ownerId: userId,
          name: input.name,
          budget: BigInt(input.budget),
          currency: input.currency,
          members: { create: { userId } },
        },
      });
    });
    return get(userId);
  }

  async function ownerFamily(userId: string) {
    const family = await db.family.findUnique({ where: { ownerId: userId } });
    if (!family) throw new AppError('FORBIDDEN', 'Only the family owner can do this');
    return family;
  }

  async function update(userId: string, input: z.output<typeof updateFamilyBody>) {
    const family = await ownerFamily(userId);
    await db.family.update({
      where: { id: family.id },
      data: {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.budget === undefined ? {} : { budget: BigInt(input.budget) }),
      },
    });
    return get(userId);
  }

  async function invite(userId: string) {
    const family = await ownerFamily(userId);
    const code = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + INVITE_LIFETIME);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Family', family.id);
      const { limits } = await subscriptions.current(userId, tx);
      if (
        limits.familyMembers !== null &&
        (await tx.familyMember.count({ where: { familyId: family.id } })) >= limits.familyMembers
      ) {
        throw new AppError('PLAN_LIMIT_REACHED', 'The family has reached its member limit');
      }
      await tx.familyInvite.deleteMany({ where: { familyId: family.id } });
      await tx.familyInvite.create({
        data: { familyId: family.id, tokenHash: hash(code), expiresAt },
      });
    });
    return { code, expiresAt: expiresAt.toISOString() };
  }

  /** Repeating it is harmless: afterwards no invitation of this family works. */
  async function revokeInvite(userId: string) {
    const family = await ownerFamily(userId);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Family', family.id);
      await tx.familyInvite.deleteMany({ where: { familyId: family.id } });
    });
  }

  async function join(userId: string, code: string) {
    const tokenHash = hash(code);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      if (await tx.familyMember.findUnique({ where: { userId } }))
        throw conflict('Already in a family');
      const pending = await tx.familyInvite.findUnique({ where: { tokenHash } });
      if (!pending) throw new AppError('NOT_FOUND', 'Invitation not found');
      await lockRow(tx, 'Family', pending.familyId);
      const valid = await tx.familyInvite.findUnique({
        where: { tokenHash },
        include: { family: { select: { ownerId: true } } },
      });
      if (!valid || valid.expiresAt <= new Date())
        throw conflict('Invitation expired or already used');
      const [joining, owner] = await Promise.all([
        tx.user.findUniqueOrThrow({ where: { id: userId }, select: { demoExpiresAt: true } }),
        tx.user.findUniqueOrThrow({
          where: { id: valid.family.ownerId },
          select: { demoExpiresAt: true },
        }),
      ]);
      if (
        Boolean(joining.demoExpiresAt) !== Boolean(owner.demoExpiresAt) ||
        (owner.demoExpiresAt && owner.demoExpiresAt <= new Date())
      ) {
        throw new AppError('FORBIDDEN', 'Demo and regular families cannot be combined');
      }
      const { limits } = await subscriptions.current(valid.family.ownerId, tx);
      if (
        limits.familyMembers !== null &&
        (await tx.familyMember.count({ where: { familyId: valid.familyId } })) >=
          limits.familyMembers
      ) {
        throw new AppError('PLAN_LIMIT_REACHED', 'The family has reached its member limit');
      }
      await tx.familyMember.create({ data: { familyId: valid.familyId, userId } });
      await tx.familyInvite.delete({ where: { tokenHash } });
    });
    return get(userId);
  }

  async function sharing(userId: string, shareSpending: boolean) {
    const result = await db.familyMember.updateMany({ where: { userId }, data: { shareSpending } });
    if (!result.count) throw missing();
    return get(userId);
  }

  async function leave(userId: string) {
    const member = await db.familyMember.findUnique({
      where: { userId },
      include: { family: true },
    });
    if (!member) throw missing();
    if (member.family.ownerId === userId) throw conflict('The owner must delete the family');
    await db.familyMember.delete({ where: { userId } });
  }

  async function removeMember(userId: string, id: string) {
    const family = await ownerFamily(userId);
    const result = await db.familyMember.deleteMany({
      where: { id, familyId: family.id, userId: { not: userId } },
    });
    if (!result.count) throw missing();
  }

  async function remove(userId: string) {
    const family = await ownerFamily(userId);
    await db.family.delete({ where: { id: family.id } });
  }
  return { get, create, update, invite, revokeInvite, join, sharing, leave, removeMember, remove };
}

export type FamilyService = ReturnType<typeof createFamilyService>;
