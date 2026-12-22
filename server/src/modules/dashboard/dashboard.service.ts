import type { Category } from '../../generated/prisma/client.js';
import { toNumber } from '../../lib/money.js';
import { addLocalDays, dateKey, periodContaining, previousPeriod } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { AccountService } from '../accounts/accounts.service.js';
import { presentCategoryRef } from '../categories/categories.service.js';
import { FEES_CATEGORY } from '../categories/defaults.js';
import type { GoalService } from '../goals/goals.service.js';
import type { PlanService } from '../plan/plan.service.js';
import type { DebtService } from '../debts/debts.service.js';
import type { BudgetService } from '../budgets/budgets.service.js';
import type { RecurringService } from '../recurring/recurring.service.js';
import { STAT_TYPES, statContribution } from '../transactions/stats.js';
import type { TransactionService } from '../transactions/transactions.service.js';

const TOP_CATEGORIES = 5;
const RECENT = 6;
const UPCOMING = 5;
const BUDGETS_SHOWN = 3;
const GOALS_SHOWN = 3;

interface StatRow {
  type: string;
  amount: bigint;
  fee: bigint;
  categoryId: string | null;
  occurredAt: Date;
}

const percentChange = (total: bigint, previous: bigint) =>
  previous > 0n ? Math.round((Number(total - previous) / Number(previous)) * 100) : null;

interface Dependencies {
  db: Database;
  accounts: AccountService;
  transactions: TransactionService;
  budgets: BudgetService;
  recurring: RecurringService;
  debts: DebtService;
  goals: GoalService;
  plan: PlanService;
}

export function createDashboardService({
  db,
  accounts,
  transactions,
  budgets,
  recurring,
  debts,
  goals,
  plan,
}: Dependencies) {
  async function overview(userId: string) {
    const now = new Date();
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true, salaryDay: true },
    });
    const salaryDay = user.salaryDay ?? 1;
    const period = periodContaining(now, salaryDay);
    const previous = previousPeriod(period, salaryDay);
    const previousCutoff = new Date(
      Math.min(
        previous.end.getTime(),
        previous.start.getTime() + (now.getTime() - period.start.getTime()),
      ),
    );

    const [
      rows,
      categories,
      accountList,
      recent,
      upcoming,
      topBudgets,
      debtSummary,
      goalPreview,
      safeToSpend,
    ] = await Promise.all([
      db.transaction.findMany({
        where: {
          userId,
          excludeFromStats: false,
          account: { currency: user.currency },
          occurredAt: { gte: previous.start, lt: period.end },
          type: { in: [...STAT_TYPES] },
        },
        select: { type: true, amount: true, fee: true, categoryId: true, occurredAt: true },
      }),
      db.category.findMany({ where: { userId } }),
      accounts.list(userId),
      transactions.recent(userId, RECENT),
      recurring.upcoming(userId, UPCOMING),
      budgets.mostUsed(userId, BUDGETS_SHOWN),
      debts.summary(userId),
      goals.preview(userId, GOALS_SHOWN),
      plan.todaySafeToSpend(userId),
    ]);

    const current = rows.filter((row) => row.occurredAt >= period.start);
    const earlier = rows.filter(
      (row) => row.occurredAt < previousCutoff && row.occurredAt < period.start,
    );
    const sum = (list: StatRow[], key: 'spending' | 'income') =>
      list.reduce((total, row) => total + statContribution(row)[key], 0n);

    const spending = sum(current, 'spending');
    const income = sum(current, 'income');
    const previousSpending = sum(earlier, 'spending');
    const previousIncome = sum(earlier, 'income');

    const daily = [];
    let runningSpending = 0n;
    let runningIncome = 0n;
    for (let day = period.start; day <= now && day < period.end; day = addLocalDays(day, 1)) {
      const next = addLocalDays(day, 1);
      let daySpending = 0n;
      let dayIncome = 0n;
      for (const row of current.filter((r) => r.occurredAt >= day && r.occurredAt < next)) {
        const { spending: s, income: i } = statContribution(row);
        runningSpending += s;
        runningIncome += i;
        daySpending += s;
        dayIncome += i;
      }
      daily.push({
        date: dateKey(day),
        spending: toNumber(runningSpending),
        income: toNumber(runningIncome),
        daySpending: toNumber(daySpending),
        dayIncome: toNumber(dayIncome),
        dayNet: toNumber(dayIncome - daySpending),
      });
    }

    return {
      currency: user.currency,
      period: { start: period.start.toISOString(), end: period.end.toISOString(), salaryDay },
      spending: {
        total: toNumber(spending),
        previous: toNumber(previousSpending),
        changePercent: percentChange(spending, previousSpending),
      },
      income: {
        total: toNumber(income),
        previous: toNumber(previousIncome),
        changePercent: percentChange(income, previousIncome),
      },
      net: {
        total: toNumber(income - spending),
        previous: toNumber(previousIncome - previousSpending),
      },
      daily,
      topCategories: topCategories(current, categories, spending),
      accounts: accountList,
      recent,
      upcoming,
      budgets: topBudgets,
      debts: {
        lent: debtSummary.lent,
        borrowed: debtSummary.borrowed,
        net: debtSummary.net,
        overdueCount: debtSummary.overdueCount,
      },
      goals: goalPreview,
      safeToSpend,
    };
  }

  /** Subcategories roll up into their parent; transfer fees land in "fees". */
  function topCategories(rows: StatRow[], categories: Category[], spending: bigint) {
    const byId = new Map(categories.map((category) => [category.id, category]));
    const fees = categories.find((category) => category.key === FEES_CATEGORY);
    const totals = new Map<string, bigint>();
    for (const row of rows) {
      const amount = statContribution(row).spending;
      const categoryId = row.type === 'TRANSFER' ? fees?.id : row.categoryId;
      if (amount === 0n || !categoryId) continue;
      const category = byId.get(categoryId);
      const rootId = category?.parentId ?? categoryId;
      totals.set(rootId, (totals.get(rootId) ?? 0n) + amount);
    }
    return [...totals]
      .filter(([, total]) => total > 0n)
      .sort(([, a], [, b]) => (b > a ? 1 : b < a ? -1 : 0))
      .slice(0, TOP_CATEGORIES)
      .flatMap(([id, total]) => {
        const category = byId.get(id);
        if (!category) return [];
        return [
          {
            category: presentCategoryRef(category),
            total: toNumber(total),
            share: spending > 0n ? Math.round((Number(total) / Number(spending)) * 1000) / 10 : 0,
          },
        ];
      });
  }

  return { overview };
}

export type DashboardService = ReturnType<typeof createDashboardService>;
