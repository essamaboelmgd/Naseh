import { sumMoney, toNumber } from '../../lib/money.js';
import {
  daysBetween,
  periodContaining,
  previousPeriod,
  startOfToday,
  type Period,
} from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { GoalService } from '../goals/goals.service.js';
import type { Obligation, RecurringService } from '../recurring/recurring.service.js';
import { STAT_TYPES, statContribution } from '../transactions/stats.js';
import { spendingClassOf } from './classification.js';
import { readInvestmentSplit, type Allocation, type InvestmentShare } from './allocation.js';
import { DEFAULT_SAVINGS_PERCENT, type StrategyCode } from './strategies.js';

const HISTORY_PERIODS = 3;

export type IncomeSource = 'PLAN' | 'PREVIOUS_PERIOD' | 'RECEIVED' | 'NONE';

export interface Settings {
  strategy: StrategyCode;
  savingsPercent: number;
  expectedIncome: number | null;
  emergencyMonths: number;
  allocation?: Allocation | null;
  investmentPercent?: number;
  investmentSplit?: InvestmentShare[] | null;
}

export interface IncomeEvent {
  date: Date;
  title: string | null;
  amount: number;
}

/** Everything about the current salary-day period that the plan, health score and safe-to-spend read. */
export interface Position {
  now: Date;
  currency: string;
  locale: string;
  salaryDay: number;
  period: Period;
  daysLeft: number;
  settings: Settings;
  income: { expected: number; source: IncomeSource; received: number; events: IncomeEvent[] };
  obligations: { items: Obligation[]; total: number; paid: number; unpaid: number };
  goals: Awaited<ReturnType<GoalService['activeGoals']>>;
  goalAllocations: Map<string, number>;
  goalsPlanned: number;
  reservations: number;
  contributed: number;
  spending: {
    total: number;
    essentials: number;
    wants: number;
    discretionary: number;
    discretionaryBeforeToday: number;
    discretionaryToday: number;
  };
  history: {
    windowIncome: number;
    windowSpending: number;
    monthlySpending: number;
    /** Earlier periods averaged into monthlySpending; 0 means this period so far. */
    spendingPeriods: number;
  };
}

interface Dependencies {
  db: Database;
  recurring: RecurringService;
  goals: GoalService;
}

const sum = sumMoney;

export function createPositionService({ db, recurring, goals }: Dependencies) {
  async function settingsOf(userId: string): Promise<Settings> {
    const row = await db.planSettings.findUnique({ where: { userId } });
    return {
      strategy: row?.strategy ?? 'RULE_50_30_20',
      savingsPercent: row?.savingsPercent ?? DEFAULT_SAVINGS_PERCENT,
      expectedIncome: row?.expectedIncome === null || !row ? null : toNumber(row.expectedIncome),
      emergencyMonths: row?.emergencyMonths ?? 3,
      allocation:
        row &&
        row.customEssentialsPercent !== null &&
        row.customWantsPercent !== null &&
        row.customSavingsPercent !== null
          ? {
              essentials: row.customEssentialsPercent,
              wants: row.customWantsPercent,
              savings: row.customSavingsPercent,
              investments: row.customInvestmentsPercent ?? 0,
              debts: row.customDebtsPercent ?? 0,
            }
          : null,
      investmentPercent: row?.investmentPercent ?? 0,
      investmentSplit: readInvestmentSplit(row?.investmentSplit ?? null),
    };
  }

  async function position(userId: string, now = new Date()): Promise<Position> {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true, salaryDay: true, locale: true },
    });
    const salaryDay = user.salaryDay ?? 1;
    const period = periodContaining(now, salaryDay);
    const earlier: Period[] = [];
    for (let last = period; earlier.length < HISTORY_PERIODS;) {
      last = previousPeriod(last, salaryDay);
      earlier.push(last);
    }
    const today = startOfToday(now);
    const oldest = earlier[earlier.length - 1] as Period;

    const [
      settings,
      rows,
      categoryList,
      obligationItems,
      goalList,
      goalContributions,
      reservations,
    ] = await Promise.all([
      settingsOf(userId),
      db.transaction.findMany({
        where: {
          userId,
          excludeFromStats: false,
          account: { currency: user.currency },
          occurredAt: { gte: oldest.start, lt: period.end },
          type: { in: [...STAT_TYPES] },
        },
        select: {
          id: true,
          type: true,
          amount: true,
          fee: true,
          title: true,
          categoryId: true,
          refundOfId: true,
          occurredAt: true,
        },
      }),
      db.category.findMany({
        where: { userId },
        select: { id: true, key: true, parentId: true },
      }),
      recurring.obligations(userId, period, user.currency),
      goals.activeGoals(userId),
      goals.contributionsByGoal(userId, period.start, period.end),
      db.task.aggregate({
        where: {
          userId,
          currency: user.currency,
          completed: false,
          reservedAt: { not: null },
          dueAt: { gte: period.start, lt: period.end },
        },
        _sum: { amount: true },
      }),
    ]);

    const within = (list: Period) =>
      rows.filter((row) => row.occurredAt >= list.start && row.occurredAt < list.end);
    const totals = (list: Period) => {
      const inPeriod = within(list);
      return {
        income: sum(inPeriod.map((row) => toNumber(statContribution(row).income))),
        spending: sum(inPeriod.map((row) => toNumber(statContribution(row).spending))),
      };
    };

    const current = within(period);
    const received = totals(period).income;
    const previousIncome = totals(earlier[0] as Period).income;
    const base = settings.expectedIncome ?? (previousIncome > 0 ? previousIncome : 0);
    const source: IncomeSource =
      received > base
        ? 'RECEIVED'
        : settings.expectedIncome !== null
          ? 'PLAN'
          : previousIncome > 0
            ? 'PREVIOUS_PERIOD'
            : 'NONE';
    const expected = Math.max(base, received);

    const refundedIds = current.flatMap((row) => (row.refundOfId ? [row.refundOfId] : []));
    const billPayments = await db.recurringOccurrence.findMany({
      where: { transactionId: { in: [...current.map((row) => row.id), ...refundedIds] } },
      select: {
        transactionId: true,
        recurring: { select: { id: true, kind: true, name: true, categoryId: true } },
      },
    });
    const paidKinds = new Map(
      billPayments.flatMap((payment) =>
        payment.transactionId ? [[payment.transactionId, payment.recurring.kind] as const] : [],
      ),
    );
    const paymentKind = (row: (typeof rows)[number]) =>
      paidKinds.get(row.id) ?? (row.refundOfId ? paidKinds.get(row.refundOfId) : undefined);
    const categories = new Map(categoryList.map((category) => [category.id, category]));

    let essentials = 0;
    let wants = 0;
    let discretionary = 0;
    let discretionaryToday = 0;
    for (const row of current) {
      const spending = toNumber(statContribution(row).spending);
      if (spending === 0) continue;
      const categoryId =
        row.type === 'TRANSFER'
          ? (categoryList.find((c) => c.key === 'fees')?.id ?? null)
          : row.categoryId;
      const kind = paymentKind(row);
      const spendingClass = kind
        ? kind === 'SUBSCRIPTION'
          ? 'WANTS'
          : 'ESSENTIALS'
        : spendingClassOf(categoryId, categories);
      if (spendingClass === 'ESSENTIALS') essentials = sum([essentials, spending]);
      else wants = sum([wants, spending]);
      if (kind) continue;
      discretionary = sum([discretionary, spending]);
      if (row.occurredAt >= today) discretionaryToday = sum([discretionaryToday, spending]);
    }

    const paymentsByTransaction = new Map(
      billPayments.flatMap((payment) =>
        payment.transactionId ? [[payment.transactionId, payment.recurring] as const] : [],
      ),
    );
    for (const row of current) {
      const payment = row.refundOfId ? paymentsByTransaction.get(row.refundOfId) : undefined;
      if (row.type !== 'REFUND' || !payment) continue;
      obligationItems.push({
        recurringId: payment.id,
        name: payment.name,
        kind: payment.kind,
        categoryId: payment.categoryId,
        dueDate: row.occurredAt,
        amount: -toNumber(row.amount),
        status: 'PAID',
        transactionId: row.id,
      });
    }
    const paid = sum(
      obligationItems.filter((i) => i.status.startsWith('PAID')).map((i) => i.amount),
    );
    const total = sum(obligationItems.map((item) => item.amount));
    // Keep this period's deposits reserved even when they complete a goal.
    const goalAllocations = new Map(
      goalList.map((goal) => {
        const deposited = toNumber(goalContributions.get(goal.id));
        const remainingAtStart = Math.max(
          0,
          sum([goal.targetAmount, -goal.savedAmount, deposited]),
        );
        return [
          goal.id,
          Math.max(0, deposited, Math.min(goal.monthlyContribution, remainingAtStart)),
        ];
      }),
    );
    const prior = earlier.map(totals);
    const priorSpending = prior.map((entry) => entry.spending).filter((value) => value > 0);
    const currentTotals = totals(period);
    const window = prior[0] && prior[0].income > 0 ? prior[0] : currentTotals;

    return {
      now,
      currency: user.currency,
      locale: user.locale,
      salaryDay,
      period,
      daysLeft: Math.max(1, daysBetween(today, period.end)),
      settings,
      income: {
        expected,
        source: expected === 0 ? 'NONE' : source,
        received,
        events: current
          .filter((row) => row.type === 'INCOME')
          .map((row) => ({ date: row.occurredAt, title: row.title, amount: toNumber(row.amount) }))
          .sort((a, b) => a.date.getTime() - b.date.getTime()),
      },
      obligations: { items: obligationItems, total, paid, unpaid: sum([total, -paid]) },
      goals: goalList,
      goalAllocations,
      reservations: toNumber(reservations._sum.amount),
      goalsPlanned: sum([...goalAllocations.values()]),
      contributed: Math.max(0, sum([...goalContributions.values()].map(toNumber))),
      spending: {
        total: currentTotals.spending,
        essentials,
        wants,
        discretionary,
        discretionaryBeforeToday: sum([discretionary, -discretionaryToday]),
        discretionaryToday,
      },
      history: {
        windowIncome: window.income,
        windowSpending: window.spending,
        monthlySpending:
          priorSpending.length > 0
            ? Math.round(sum(priorSpending) / priorSpending.length)
            : currentTotals.spending,
        spendingPeriods: priorSpending.length,
      },
    };
  }

  return { position, settingsOf };
}

export type PositionService = ReturnType<typeof createPositionService>;
