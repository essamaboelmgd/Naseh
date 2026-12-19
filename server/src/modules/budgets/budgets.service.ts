import type { Budget, Category, Prisma } from '../../generated/prisma/client.js';
import { withQuotaLock } from '../../lib/quota-lock.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import {
  daysBetween,
  periodContaining,
  previousPeriod,
  previousWeek,
  startOfToday,
  weekContaining,
  type Period,
} from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { z } from 'zod';
import type { CategoryService } from '../categories/categories.service.js';
import { presentCategoryRef } from '../categories/categories.service.js';
import { FEES_CATEGORY } from '../categories/defaults.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import {
  FREE_HISTORY_DAYS,
  type TransactionService,
} from '../transactions/transactions.service.js';
import { DAY, addMs } from '../../lib/time.js';
import type { createBudgetBody, updateBudgetBody } from './budgets.schemas.js';

const HISTORY_PERIODS = 6;
const DETAIL_TRANSACTIONS = 20;

interface UserContext {
  salaryDay: number;
  currency: string;
}

type CreateInput = z.output<typeof createBudgetBody>;
type UpdateInput = z.output<typeof updateBudgetBody>;

const withCategories = { categories: { include: { category: true } } } as const;
type BudgetRow = Prisma.BudgetGetPayload<{ include: typeof withCategories }>;

interface Counted {
  type: string;
  amount: bigint;
  fee: bigint;
  occurredAt: Date;
}

const countedAmount = (row: Counted) =>
  row.type === 'EXPENSE' ? row.amount : row.type === 'REFUND' ? -row.amount : row.fee;

function sumWithin(rows: Counted[], period: Period): bigint {
  const total = rows
    .filter((row) => row.occurredAt >= period.start && row.occurredAt < period.end)
    .reduce((sum, row) => sum + countedAmount(row), 0n);
  return total > 0n ? total : 0n;
}

/** Newest period first, `count` of them, ending with the one containing `now`. */
function periodsOf(budget: Pick<Budget, 'period'>, salaryDay: number, now: Date, count: number) {
  const monthly = budget.period === 'MONTHLY';
  const periods = [monthly ? periodContaining(now, salaryDay) : weekContaining(now)];
  while (periods.length < count) {
    const last = periods[periods.length - 1] as Period;
    periods.push(monthly ? previousPeriod(last, salaryDay) : previousWeek(last));
  }
  return periods;
}

function statusOf(percent: number, alertPercent: number, over: boolean) {
  if (over) return 'OVER' as const;
  return percent >= alertPercent ? ('NEAR' as const) : ('ON_TRACK' as const);
}

interface Dependencies {
  db: Database;
  subscriptions: SubscriptionService;
  categories: CategoryService;
  transactions: TransactionService;
}

export function createBudgetService({ db, subscriptions, categories, transactions }: Dependencies) {
  async function owned(userId: string, id: string, client: Prisma.TransactionClient = db) {
    const budget = await client.budget.findFirst({
      where: { id, userId },
      include: withCategories,
    });
    if (!budget) throw new AppError('NOT_FOUND', 'Budget not found');
    return budget;
  }

  /** Chosen categories plus their subcategories, and whether transfer fees count. */
  async function scope(userId: string, chosen: Category[]) {
    const all = await db.category.findMany({
      where: { userId },
      select: { id: true, parentId: true, key: true },
    });
    const ids = new Set(chosen.map((category) => category.id));
    for (const category of all)
      if (category.parentId && ids.has(category.parentId)) ids.add(category.id);
    const fees = all.find((category) => category.key === FEES_CATEGORY);
    return { categoryIds: [...ids], includesFees: fees ? ids.has(fees.id) : false };
  }

  function matching(
    userId: string,
    categoryIds: string[],
    includesFees: boolean,
    currency: string,
  ) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      excludeFromStats: false,
      account: { currency },
      OR: [
        { type: 'EXPENSE', categoryId: { in: categoryIds } },
        { type: 'REFUND', refundOf: { categoryId: { in: categoryIds }, excludeFromStats: false } },
        ...(includesFees ? [{ type: 'TRANSFER' as const, fee: { gt: 0n } }] : []),
      ],
    };
    return where;
  }

  async function compute(userId: string, budget: BudgetRow, user: UserContext, now: Date) {
    const { salaryDay, currency } = user;
    const chosen = budget.categories.map((entry) => entry.category);
    const { categoryIds, includesFees } = await scope(userId, chosen);
    const [current, previous] = periodsOf(budget, salaryDay, now, 2) as [Period, Period];
    const rows = await db.transaction.findMany({
      where: {
        AND: [
          matching(userId, categoryIds, includesFees, currency),
          { occurredAt: { gte: previous.start, lt: current.end } },
        ],
      },
      select: { type: true, amount: true, fee: true, occurredAt: true },
    });

    const amount = toNumber(budget.amount);
    const spent = toNumber(sumWithin(rows, current));
    const percent = Math.floor((spent * 100) / amount);
    const daysLeft = Math.max(1, daysBetween(startOfToday(now), current.end));
    const remaining = amount - spent;

    return {
      id: budget.id,
      name: budget.name,
      amount,
      period: budget.period,
      categories: chosen.map(presentCategoryRef),
      alertPercent: budget.alertPercent,
      archived: budget.archivedAt !== null,
      createdAt: budget.createdAt.toISOString(),
      range: { start: current.start.toISOString(), end: current.end.toISOString() },
      spent,
      remaining,
      percent,
      status: statusOf(percent, budget.alertPercent, remaining < 0),
      daysLeft,
      dailyAllowance: Math.floor(Math.max(0, remaining) / daysLeft),
      previousSpent: toNumber(sumWithin(rows, previous)),
      match: { categoryIds, includesFees, current },
    };
  }

  async function userContext(userId: string): Promise<UserContext> {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { salaryDay: true, currency: true },
    });
    return { salaryDay: user.salaryDay ?? 1, currency: user.currency };
  }

  async function presentAll(userId: string, rows: BudgetRow[]) {
    const user = await userContext(userId);
    const now = new Date();
    const computed = await Promise.all(rows.map((row) => compute(userId, row, user, now)));
    return computed.map(({ match: _match, ...budget }) => budget);
  }

  async function list(userId: string, includeArchived = false) {
    const rows = await db.budget.findMany({
      where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
      include: withCategories,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const budgets = await presentAll(userId, rows);
    const active = budgets.filter((budget) => !budget.archived);
    return {
      budgets,
      summary: {
        totalBudgeted: active.reduce((sum, budget) => sum + budget.amount, 0),
        totalSpent: active.reduce((sum, budget) => sum + budget.spent, 0),
        dailyAllowance: active.reduce((sum, budget) => sum + budget.dailyAllowance, 0),
      },
    };
  }

  /** The budgets closest to (or furthest past) their limit, for the home screen. */
  async function mostUsed(userId: string, take: number) {
    const { budgets } = await list(userId);
    return budgets.sort((a, b) => b.percent - a.percent).slice(0, take);
  }

  async function detail(userId: string, id: string) {
    const row = await owned(userId, id);
    const user = await userContext(userId);
    const now = new Date();
    const { match, ...budget } = await compute(userId, row, user, now);

    const periods = periodsOf(row, user.salaryDay, now, HISTORY_PERIODS).reverse();
    const first = periods[0] as Period;
    const rows = await db.transaction.findMany({
      where: {
        AND: [
          matching(userId, match.categoryIds, match.includesFees, user.currency),
          { occurredAt: { gte: first.start, lt: match.current.end } },
        ],
      },
      select: { type: true, amount: true, fee: true, occurredAt: true },
    });
    const plan = await subscriptions.current(userId);
    const limitedFrom = plan.limits.fullHistory ? null : addMs(now, -FREE_HISTORY_DAYS * DAY);
    const visible = periods.filter((period) => !limitedFrom || period.end > limitedFrom);
    const history = visible.map((period) => ({
      start: period.start.toISOString(),
      end: period.end.toISOString(),
      spent: toNumber(sumWithin(rows, period)),
      amount: budget.amount,
    }));

    return {
      budget,
      history,
      transactions: await transactions.matching(
        {
          AND: [
            matching(userId, match.categoryIds, match.includesFees, user.currency),
            { occurredAt: { gte: match.current.start, lt: match.current.end } },
          ],
        },
        DETAIL_TRANSACTIONS,
      ),
    };
  }

  /** Every id must be one of the user's own, active expense categories. */
  async function resolveCategories(userId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    const found: Category[] = [];
    for (const id of unique) {
      const category = await categories.owned(userId, id);
      if (category.kind !== 'EXPENSE') {
        throw new AppError('VALIDATION_FAILED', 'Budgets track expense categories only', {
          field: 'categoryIds',
          reason: 'KIND_MISMATCH',
        });
      }
      if (category.archivedAt) {
        throw new AppError('VALIDATION_FAILED', 'This category is archived', {
          field: 'categoryIds',
          reason: 'ARCHIVED',
        });
      }
      found.push(category);
    }
    return found;
  }

  async function create(userId: string, input: CreateInput) {
    const chosen = await resolveCategories(userId, input.categoryIds);
    const row = await withQuotaLock(db, userId, async (tx) => {
      const active = await tx.budget.count({ where: { userId, archivedAt: null } });
      await subscriptions.assertWithinQuota(userId, 'budgets', active, tx);
      return tx.budget.create({
        data: {
          userId,
          name: input.name,
          amount: BigInt(input.amount),
          period: input.period,
          alertPercent: input.alertPercent,
          sortOrder: active,
          categories: { create: chosen.map((category) => ({ categoryId: category.id })) },
        },
        include: withCategories,
      });
    });
    const [budget] = await presentAll(userId, [row]);
    return budget as NonNullable<typeof budget>;
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const row = await withQuotaLock(db, userId, async (tx) => {
      const current = await owned(userId, id, tx);
      const { archived, amount, categoryIds, ...rest } = input;
      if (archived === false && current.archivedAt) {
        const active = await tx.budget.count({ where: { userId, archivedAt: null } });
        await subscriptions.assertWithinQuota(userId, 'budgets', active, tx);
      }
      const chosen = categoryIds ? await resolveCategories(userId, categoryIds) : null;

      await tx.budget.update({
        where: { id },
        data: {
          ...rest,
          ...(amount === undefined ? {} : { amount: BigInt(amount) }),
          ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
          ...(chosen
            ? {
                categories: {
                  deleteMany: {},
                  create: chosen.map((category) => ({ categoryId: category.id })),
                },
              }
            : {}),
        },
      });
      return owned(userId, id, tx);
    });
    const [budget] = await presentAll(userId, [row]);
    return budget as NonNullable<typeof budget>;
  }

  async function remove(userId: string, id: string) {
    await owned(userId, id);
    await db.budget.delete({ where: { id } });
  }

  return { list, mostUsed, detail, create, update, remove };
}

export type BudgetService = ReturnType<typeof createBudgetService>;
