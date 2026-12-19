import { toNumber } from '../../lib/money.js';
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
import { DEFAULT_SAVINGS_PERCENT, type StrategyCode } from './strategies.js';

const HISTORY_PERIODS = 3;

export type IncomeSource = 'PLAN' | 'PREVIOUS_PERIOD' | 'RECEIVED' | 'NONE';

export interface Settings {
  strategy: StrategyCode;
  savingsPercent: number;
  expectedIncome: number | null;
  emergencyMonths: number;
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
  };
}

interface Dependencies {
  db: Database;
  recurring: RecurringService;
  goals: GoalService;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function createPositionService({ db, recurring, goals }: Dependencies) {
  async function settingsOf(userId: string): Promise<Settings> {
    const row = await db.planSettings.findUnique({ where: { userId } });
    return {
      strategy: row?.strategy ?? 'RULE_50_30_20',
      savingsPercent: row?.savingsPercent ?? DEFAULT_SAVINGS_PERCENT,
      expectedIncome: row?.expectedIncome === null || !row ? null : toNumber(row.expectedIncome),
      emergencyMonths: row?.emergencyMonths ?? 3,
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

    const [settings, rows, categoryList, obligationItems, goalList, contributed, reservations] =
      await Promise.all([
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
        goals.netContributed(userId, period.start, period.end),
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
      select: { transactionId: true, recurring: { select: { kind: true } } },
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
      if (spendingClass === 'ESSENTIALS') essentials += spending;
      else wants += spending;
      if (kind) continue;
      discretionary += spending;
      if (row.occurredAt >= today) discretionaryToday += spending;
    }

    const paid = sum(
      obligationItems.filter((i) => i.status.startsWith('PAID')).map((i) => i.amount),
    );
    const total = sum(obligationItems.map((item) => item.amount));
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
      obligations: { items: obligationItems, total, paid, unpaid: total - paid },
      goals: goalList,
      reservations: toNumber(reservations._sum.amount),
      goalsPlanned: sum(
        goalList
          .filter((goal) => goal.status !== 'DONE')
          .map((goal) => Math.min(goal.monthlyContribution, goal.remainingAmount)),
      ),
      contributed: Math.max(0, toNumber(contributed)),
      spending: {
        total: currentTotals.spending,
        essentials,
        wants,
        discretionary,
        discretionaryBeforeToday: discretionary - discretionaryToday,
        discretionaryToday,
      },
      history: {
        windowIncome: window.income,
        windowSpending: window.spending,
        monthlySpending:
          priorSpending.length > 0
            ? Math.round(sum(priorSpending) / priorSpending.length)
            : currentTotals.spending,
      },
    };
  }

  return { position, settingsOf };
}

export type PositionService = ReturnType<typeof createPositionService>;
