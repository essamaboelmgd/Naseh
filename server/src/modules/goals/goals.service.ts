import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import { withQuotaLock } from '../../lib/quota-lock.js';
import { lockRow } from '../../lib/row-lock.js';
import { dateKey, localDate, parseDateKey, startOfLocalDay } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { z } from 'zod';
import { accountRefSelect, presentAccountRef } from '../accounts/account-ref.js';
import type { AccountService } from '../accounts/accounts.service.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type {
  GoalIcon,
  GoalTone,
  addContributionBody,
  createGoalBody,
  updateContributionBody,
  updateGoalBody,
} from './goals.schemas.js';
import { goalProgress } from './progress.js';

const AVERAGE_MONTH_DAYS = 30.4375;
const DAY_MS = 86_400_000;
const SERIES_MONTHS_BACK = 5;
const SERIES_MONTHS_AHEAD = 6;
const RECENT_CONTRIBUTIONS = 5;
const DETAIL_CONTRIBUTIONS = 200;

type CreateInput = z.output<typeof createGoalBody>;
type UpdateInput = z.output<typeof updateGoalBody>;
type ContributionInput = z.output<typeof addContributionBody>;
type ContributionChanges = z.output<typeof updateContributionBody>;

const withEntries = {
  contributions: { select: { type: true, amount: true, occurredAt: true } },
} as const;
type GoalRow = Prisma.GoalGetPayload<{ include: typeof withEntries }>;

const signed = (entry: { type: string; amount: bigint }) =>
  entry.type === 'DEPOSIT' ? entry.amount : -entry.amount;

const savedOf = (row: GoalRow, before?: Date) =>
  row.contributions
    .filter((entry) => !before || entry.occurredAt < before)
    .reduce((sum, entry) => sum + signed(entry), 0n);

function invalid(
  field: string,
  reason: string,
  message: string,
  extra: Record<string, unknown> = {},
): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason, ...extra });
}

export function presentGoal(row: GoalRow, now: Date) {
  const target = toNumber(row.targetAmount);
  const saved = Math.max(0, toNumber(savedOf(row)));
  const monthlyContribution = toNumber(row.monthlyContribution);
  const progress = goalProgress({
    target,
    saved,
    monthlyContribution,
    deadline: row.deadline,
    now,
  });
  const last = row.contributions.reduce<Date | null>(
    (latest, entry) => (!latest || entry.occurredAt > latest ? entry.occurredAt : latest),
    null,
  );
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    icon: row.icon as GoalIcon,
    tone: row.tone as GoalTone,
    note: row.note,
    priority: row.priority,
    targetAmount: target,
    savedAmount: saved,
    remainingAmount: progress.remaining,
    percent: progress.percent,
    monthlyContribution,
    deadline: row.deadline ? dateKey(row.deadline) : null,
    monthsLeft: progress.monthsLeft,
    monthlyNeeded: progress.monthlyNeeded,
    shortfall: progress.shortfall,
    etaDate: progress.etaDate ? dateKey(progress.etaDate) : null,
    etaMonths: progress.etaMonths,
    status: progress.status,
    completedAt: row.completedAt?.toISOString() ?? null,
    monthsToComplete: row.completedAt
      ? Math.max(
          1,
          Math.ceil(
            (row.completedAt.getTime() - row.createdAt.getTime()) / DAY_MS / AVERAGE_MONTH_DAYS,
          ),
        )
      : null,
    lastContributionAt: last?.toISOString() ?? null,
    archived: row.archivedAt !== null,
    createdAt: row.createdAt.toISOString(),
  };
}

type PresentedGoal = ReturnType<typeof presentGoal>;

/** Month-end totals for the last months and projected ones for the months ahead. */
function savingsSeries(rows: GoalRow[], now: Date) {
  const { year, month } = localDate(now);
  const points = [];
  for (let offset = -SERIES_MONTHS_BACK; offset <= SERIES_MONTHS_AHEAD; offset += 1) {
    const first = startOfLocalDay(year, month + offset, 1);
    const next = startOfLocalDay(year, month + offset + 1, 1);
    const { year: y, month: m } = localDate(first);
    const saved = rows.reduce((sum, row) => {
      if (offset <= 0) return sum + Math.max(0, toNumber(savedOf(row, next)));
      const now_ = Math.max(0, toNumber(savedOf(row)));
      const target = toNumber(row.targetAmount);
      return (
        sum + Math.max(now_, Math.min(target, now_ + toNumber(row.monthlyContribution) * offset))
      );
    }, 0);
    points.push({ month: `${y}-${String(m).padStart(2, '0')}`, saved, projected: offset > 0 });
  }
  return points;
}

interface Dependencies {
  db: Database;
  subscriptions: SubscriptionService;
  accounts: AccountService;
}

export function createGoalService({ db, subscriptions, accounts }: Dependencies) {
  async function owned(userId: string, id: string, client: Prisma.TransactionClient = db) {
    const row = await client.goal.findFirst({ where: { id, userId }, include: withEntries });
    if (!row) throw new AppError('NOT_FOUND', 'Goal not found');
    return row;
  }

  const activeCount = (userId: string, client: Prisma.TransactionClient = db) =>
    client.goal.count({ where: { userId, archivedAt: null } });

  async function assertNoSecondEmergency(userId: string, client: Prisma.TransactionClient = db) {
    const existing = await client.goal.count({
      where: { userId, kind: 'EMERGENCY', archivedAt: null },
    });
    if (existing > 0) invalid('kind', 'ALREADY_EXISTS', 'You already have an emergency fund goal');
  }

  async function syncCompletion(id: string, client: Prisma.TransactionClient = db) {
    const row = await client.goal.findUniqueOrThrow({ where: { id }, include: withEntries });
    const done = savedOf(row) >= row.targetAmount;
    if (done && !row.completedAt) {
      await client.goal.update({ where: { id }, data: { completedAt: new Date() } });
    } else if (!done && row.completedAt) {
      await client.goal.update({ where: { id }, data: { completedAt: null } });
    }
  }

  async function activeGoals(userId: string): Promise<PresentedGoal[]> {
    const rows = await db.goal.findMany({
      where: { userId, archivedAt: null },
      include: withEntries,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const now = new Date();
    return rows.map((row) => presentGoal(row, now));
  }

  /** Goals for the home screen: unfinished first, then in the user's order. */
  async function preview(userId: string, take: number) {
    const goals = await activeGoals(userId);
    return [...goals]
      .sort((a, b) => Number(a.status === 'DONE') - Number(b.status === 'DONE'))
      .slice(0, take);
  }

  async function netContributed(userId: string, start: Date, end: Date) {
    const entries = await db.goalContribution.findMany({
      where: { goal: { userId }, occurredAt: { gte: start, lt: end } },
      select: { type: true, amount: true },
    });
    return entries.reduce((sum, entry) => sum + signed(entry), 0n);
  }

  async function contributionsByGoal(userId: string, start: Date, end: Date) {
    const entries = await db.goalContribution.groupBy({
      by: ['goalId', 'type'],
      where: { goal: { userId }, occurredAt: { gte: start, lt: end } },
      _sum: { amount: true },
    });
    const totals = new Map<string, bigint>();
    for (const entry of entries) {
      totals.set(
        entry.goalId,
        (totals.get(entry.goalId) ?? 0n) +
          signed({ type: entry.type, amount: entry._sum.amount ?? 0n }),
      );
    }
    return totals;
  }

  async function list(userId: string, includeArchived = false) {
    const rows = await db.goal.findMany({
      where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
      include: withEntries,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const now = new Date();
    const goals = rows.map((row) => presentGoal(row, now));
    const activeRows = rows.filter((row) => !row.archivedAt);
    const active = goals.filter((goal) => !goal.archived);
    const unfinished = active.filter((goal) => goal.status !== 'DONE');
    const totalSaved = active.reduce((sum, goal) => sum + goal.savedAmount, 0);
    const totalTarget = active.reduce((sum, goal) => sum + goal.targetAmount, 0);
    const nearest = [...unfinished].sort(
      (a, b) => b.percent - a.percent || a.remainingAmount - b.remainingAmount,
    )[0];
    const lastCompleted = active
      .filter((goal) => goal.completedAt)
      .sort((a, b) => (b.completedAt as string).localeCompare(a.completedAt as string))[0];

    const recent = await db.goalContribution.findMany({
      where: { goal: { userId, archivedAt: null } },
      include: {
        account: accountRefSelect,
        goal: { select: { name: true, icon: true, tone: true } },
      },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: RECENT_CONTRIBUTIONS,
    });

    return {
      goals,
      summary: {
        activeCount: unfinished.length,
        completedCount: active.length - unfinished.length,
        totalSaved,
        totalTarget,
        percent: totalTarget > 0 ? Math.min(100, Math.floor((totalSaved * 100) / totalTarget)) : 0,
        plannedMonthly: unfinished.reduce((sum, goal) => sum + goal.monthlyContribution, 0),
        nearestId: nearest?.id ?? null,
        lastCompleted: lastCompleted ?? null,
        series: savingsSeries(activeRows, now),
        recentContributions: recent.map((entry) => ({
          ...presentContribution(entry),
          goalName: entry.goal.name,
          goalIcon: entry.goal.icon as GoalIcon,
          goalTone: entry.goal.tone as GoalTone,
        })),
      },
    };
  }

  async function detail(userId: string, id: string) {
    const row = await owned(userId, id);
    const entries = await db.goalContribution.findMany({
      where: { goalId: id },
      include: { account: accountRefSelect },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: DETAIL_CONTRIBUTIONS,
    });
    return { goal: presentGoal(row, new Date()), contributions: entries.map(presentContribution) };
  }

  const parseDeadline = (value: string | null | undefined) =>
    value ? parseDateKey(value) : value === null ? null : undefined;

  async function create(userId: string, input: CreateInput) {
    const row = await withQuotaLock(db, userId, async (tx) => {
      const active = await activeCount(userId, tx);
      await subscriptions.assertWithinQuota(userId, 'goals', active, tx);
      if (input.kind === 'EMERGENCY') await assertNoSecondEmergency(userId, tx);
      return tx.goal.create({
        data: {
          userId,
          kind: input.kind,
          name: input.name,
          icon: input.icon,
          tone: input.tone,
          note: input.note ?? null,
          priority: input.priority,
          targetAmount: BigInt(input.targetAmount),
          monthlyContribution: BigInt(input.monthlyContribution),
          deadline: parseDeadline(input.deadline) ?? null,
          sortOrder: active,
        },
        include: withEntries,
      });
    });
    return presentGoal(row, new Date());
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    return withQuotaLock(db, userId, async (tx) => {
      await lockRow(tx, 'Goal', id);
      const current = await owned(userId, id, tx);
      const { archived, targetAmount, monthlyContribution, deadline, ...rest } = input;
      if (archived === false && current.archivedAt) {
        await subscriptions.assertWithinQuota(userId, 'goals', await activeCount(userId, tx), tx);
        if (current.kind === 'EMERGENCY') await assertNoSecondEmergency(userId, tx);
      }
      await tx.goal.update({
        where: { id },
        data: {
          ...rest,
          ...(targetAmount === undefined ? {} : { targetAmount: BigInt(targetAmount) }),
          ...(monthlyContribution === undefined
            ? {}
            : { monthlyContribution: BigInt(monthlyContribution) }),
          ...(deadline === undefined ? {} : { deadline: parseDeadline(deadline) }),
          ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
        },
      });
      await syncCompletion(id, tx);
      return presentGoal(await owned(userId, id, tx), new Date());
    });
  }

  async function remove(userId: string, id: string) {
    await owned(userId, id);
    await db.goal.delete({ where: { id } });
  }

  async function assertUsableAccount(
    tx: Prisma.TransactionClient,
    userId: string,
    accountId: string,
  ) {
    await lockRow(tx, 'Account', accountId);
    const account = await accounts.owned(userId, accountId, tx);
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    if (account.archivedAt) invalid('accountId', 'ARCHIVED', 'This account is archived');
    if (account.currency !== user.currency)
      invalid('accountId', 'CURRENCY_MISMATCH', 'The account must use the goal currency');
  }

  function assertWithdrawable(amount: bigint, saved: bigint) {
    if (amount > saved) {
      invalid('amount', 'EXCEEDS_SAVED', 'You cannot withdraw more than what is saved', {
        saved: toNumber(saved),
      });
    }
  }

  async function contribute(userId: string, id: string, input: ContributionInput) {
    const amount = BigInt(input.amount);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Goal', id);
      const goal = await owned(userId, id, tx);
      if (goal.archivedAt) invalid('goal', 'ARCHIVED', 'This goal is archived');
      if (input.accountId) await assertUsableAccount(tx, userId, input.accountId);
      if (input.type === 'WITHDRAWAL') assertWithdrawable(amount, savedOf(goal));
      await tx.goalContribution.create({
        data: {
          goalId: id,
          type: input.type,
          amount,
          accountId: input.accountId ?? null,
          note: input.note ?? null,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
      });
      await syncCompletion(id, tx);
    });
    return detail(userId, id);
  }

  async function updateContribution(
    userId: string,
    id: string,
    contributionId: string,
    input: ContributionChanges,
  ) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Goal', id);
      const goal = await owned(userId, id, tx);
      const entry = await tx.goalContribution.findFirst({
        where: { id: contributionId, goalId: id },
      });
      if (!entry) throw new AppError('NOT_FOUND', 'Contribution not found');
      if (goal.archivedAt) invalid('goal', 'ARCHIVED', 'This goal is archived');
      if (input.accountId && input.accountId !== entry.accountId) {
        await assertUsableAccount(tx, userId, input.accountId);
      }
      if (input.amount !== undefined) {
        const amount = BigInt(input.amount);
        const savedWithout = savedOf(goal) - signed(entry);
        if (entry.type === 'WITHDRAWAL') assertWithdrawable(amount, savedWithout);
        else if (savedWithout + amount < 0n) {
          invalid('amount', 'WITHDRAWN_ALREADY', 'Part of this deposit was already withdrawn', {
            min: toNumber(-savedWithout),
          });
        }
      }
      await tx.goalContribution.update({
        where: { id: contributionId },
        data: {
          ...(input.amount === undefined ? {} : { amount: BigInt(input.amount) }),
          ...(input.accountId === undefined ? {} : { accountId: input.accountId }),
          ...(input.note === undefined ? {} : { note: input.note }),
          ...(input.occurredAt === undefined ? {} : { occurredAt: new Date(input.occurredAt) }),
        },
      });
      await syncCompletion(id, tx);
    });
    return detail(userId, id);
  }

  async function removeContribution(userId: string, id: string, contributionId: string) {
    await owned(userId, id);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Goal', id);
      const goal = await tx.goal.findFirstOrThrow({
        where: { id, userId },
        include: withEntries,
      });
      const entry = await tx.goalContribution.findFirst({
        where: { id: contributionId, goalId: id },
      });
      if (!entry) throw new AppError('NOT_FOUND', 'Contribution not found');
      if (entry.type === 'DEPOSIT' && savedOf(goal) - entry.amount < 0n) {
        invalid('contribution', 'WITHDRAWN_ALREADY', 'Part of this deposit was already withdrawn');
      }
      await tx.goalContribution.delete({ where: { id: contributionId } });
      await syncCompletion(id, tx);
    });
    return detail(userId, id);
  }

  return {
    list,
    detail,
    create,
    update,
    remove,
    contribute,
    updateContribution,
    removeContribution,
    activeGoals,
    preview,
    netContributed,
    contributionsByGoal,
  };
}

export type GoalService = ReturnType<typeof createGoalService>;

function presentContribution(entry: {
  id: string;
  goalId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  amount: bigint;
  note: string | null;
  occurredAt: Date;
  createdAt: Date;
  account: Parameters<typeof presentAccountRef>[0] | null;
}) {
  return {
    id: entry.id,
    goalId: entry.goalId,
    type: entry.type,
    amount: toNumber(entry.amount),
    account: entry.account ? presentAccountRef(entry.account) : null,
    note: entry.note,
    occurredAt: entry.occurredAt.toISOString(),
    createdAt: entry.createdAt.toISOString(),
  };
}
