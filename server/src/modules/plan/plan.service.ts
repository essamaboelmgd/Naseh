import { addLocalDays, dateKey } from '../../lib/period.js';
import { divRound, sumMoney, toNumber } from '../../lib/money.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { Database } from '../../lib/prisma.js';
import type { z } from 'zod';
import type { BudgetService } from '../budgets/budgets.service.js';
import { asLocale } from '../health/messages.js';
import { emergencySaved, type HealthService } from '../health/health.service.js';
import { insightsFor } from './insights.js';
import type { Position, PositionService } from './position.js';
import { safeToSpend } from './safe-to-spend.js';
import { splitFor } from './strategies.js';
import { bucketAmounts, investmentPlan, type Allocation } from './allocation.js';
import type { previewPlanBody, updatePlanBody } from './plan.schemas.js';

type UpdateInput = z.output<typeof updatePlanBody>;
type PreviewInput = z.output<typeof previewPlanBody>;

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

interface BucketActivity {
  investments: number;
  debts: number;
}

function allocationOf(current: Position): Allocation {
  return (
    current.settings.allocation ?? {
      ...splitFor(current.settings.strategy, current.settings.savingsPercent),
      investments: 0,
      debts: 0,
    }
  );
}

function presentBuckets(current: Position, activity: BucketActivity) {
  const allocation = allocationOf(current);
  const planned = bucketAmounts(current.income.expected, allocation);
  const over = (spent: number, limit: number) =>
    spent > limit ? ('OVER' as const) : ('ON_TRACK' as const);
  const reached = (spent: number, target: number) =>
    spent >= target ? ('ON_TRACK' as const) : ('BEHIND' as const);
  const rows = [
    {
      key: 'ESSENTIALS' as const,
      share: 'essentials' as const,
      spent: current.spending.essentials,
      status: over,
    },
    { key: 'WANTS' as const, share: 'wants' as const, spent: current.spending.wants, status: over },
    {
      key: 'SAVINGS' as const,
      share: 'savings' as const,
      spent: current.contributed,
      status: reached,
    },
    {
      key: 'INVESTMENTS' as const,
      share: 'investments' as const,
      spent: activity.investments,
      status: reached,
    },
    { key: 'DEBTS' as const, share: 'debts' as const, spent: activity.debts, status: reached },
  ];
  return {
    amounts: planned,
    buckets: rows
      .filter(
        (row) =>
          row.key === 'ESSENTIALS' ||
          row.key === 'WANTS' ||
          row.key === 'SAVINGS' ||
          allocation[row.share] > 0,
      )
      .map((row) => ({
        key: row.key,
        percent: allocation[row.share],
        planned: planned[row.share],
        spent: row.spent,
        status: row.status(row.spent, planned[row.share]),
      })),
  };
}

const untitled = (title: string | null) => (title?.trim() ? title.trim() : null);

function presentTimeline(current: Position, pool: number) {
  const income: Array<{
    type: 'INCOME';
    date: string | null;
    title: string | null;
    amount: number;
    status: 'DONE' | 'EXPECTED';
    kind: null;
    recurringId: null;
  }> =
    current.income.events.length > 0
      ? current.income.events.map((event) => ({
          type: 'INCOME' as const,
          date: dateKey(event.date),
          title: untitled(event.title),
          amount: event.amount,
          status: 'DONE' as const,
          kind: null,
          recurringId: null,
        }))
      : current.income.expected > 0
        ? [
            {
              type: 'INCOME' as const,
              date: dateKey(current.period.start),
              title: 'دخل متوقع لسه ما اتقبضش',
              amount: current.income.expected,
              status: 'EXPECTED' as const,
              kind: null,
              recurringId: null,
            },
          ]
        : [];
  if (current.income.events.length > 0 && current.income.expected > current.income.received) {
    income.push({
      type: 'INCOME',
      date: null,
      title: 'دخل متوقع لسه ما اتقبضش',
      amount: current.income.expected - current.income.received,
      status: 'EXPECTED',
      kind: null,
      recurringId: null,
    });
  }
  const goals =
    current.goalsPlanned > 0
      ? [
          {
            type: 'GOALS' as const,
            date: null,
            title: null,
            amount: -current.goalsPlanned,
            status: 'PENDING' as const,
            kind: null,
            recurringId: null,
          },
        ]
      : [];
  const obligations = current.obligations.items.map((item) => ({
    type: 'OBLIGATION' as const,
    date: dateKey(item.dueDate),
    title: untitled(item.name),
    amount: -item.amount,
    status: item.status.startsWith('PAID')
      ? ('DONE' as const)
      : item.status === 'OVERDUE'
        ? ('OVERDUE' as const)
        : ('PENDING' as const),
    kind: item.kind,
    recurringId: item.recurringId,
  }));
  const leftover = {
    type: 'LEFTOVER' as const,
    date: dateKey(addLocalDays(current.period.end, -1)),
    title: null,
    amount: pool,
    status: 'PENDING' as const,
    kind: null,
    recurringId: null,
  };
  return [...income, ...goals, ...obligations, leftover];
}

interface Dependencies {
  db: Database;
  position: PositionService;
  health: HealthService;
  budgets: BudgetService;
}

export function createPlanService({ db, position, health, budgets }: Dependencies) {
  async function updateSettings(userId: string, input: UpdateInput) {
    const data = {
      ...(input.strategy === undefined ? {} : { strategy: input.strategy }),
      ...(input.savingsPercent === undefined ? {} : { savingsPercent: input.savingsPercent }),
      ...(input.allocation === undefined && input.strategy === undefined
        ? {}
        : {
            customEssentialsPercent: input.allocation?.essentials ?? null,
            customWantsPercent: input.allocation?.wants ?? null,
            customSavingsPercent: input.allocation?.savings ?? null,
            customInvestmentsPercent: input.allocation?.investments ?? null,
            customDebtsPercent: input.allocation?.debts ?? null,
          }),
      ...(input.investmentPercent === undefined
        ? {}
        : { investmentPercent: input.investmentPercent }),
      ...(input.investmentSplit === undefined
        ? {}
        : {
            investmentSplit:
              input.investmentSplit === null
                ? Prisma.DbNull
                : input.investmentSplit.filter((share) => share.percent > 0),
          }),
      ...(input.emergencyMonths === undefined ? {} : { emergencyMonths: input.emergencyMonths }),
      ...(input.expectedIncome === undefined
        ? {}
        : { expectedIncome: input.expectedIncome === null ? null : BigInt(input.expectedIncome) }),
    };
    await db.planSettings.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return overview(userId);
  }

  async function bucketActivity(userId: string, current: Position): Promise<BucketActivity> {
    const within = { gte: current.period.start, lt: current.period.end };
    const [buys, repayments] = await Promise.all([
      db.holdingTrade.aggregate({
        where: { type: 'BUY', occurredAt: within, holding: { userId } },
        _sum: { amount: true },
      }),
      db.debtPayment.aggregate({
        where: {
          occurredAt: within,
          debt: { userId, direction: 'BORROWED', currency: current.currency },
        },
        _sum: { amount: true },
      }),
    ]);
    return { investments: toNumber(buys._sum.amount), debts: toNumber(repayments._sum.amount) };
  }

  async function preview(userId: string, input: PreviewInput) {
    const current = await position.position(userId);
    const amounts = bucketAmounts(current.income.expected, input.allocation);
    const split =
      input.investmentSplit === undefined
        ? (current.settings.investmentSplit ?? null)
        : input.investmentSplit;
    return {
      currency: current.currency,
      income: current.income.expected,
      buckets: (Object.keys(amounts) as Array<keyof Allocation>).map((key) => ({
        key: key.toUpperCase() as Uppercase<keyof Allocation>,
        percent: input.allocation[key],
        planned: amounts[key],
      })),
      investment: investmentPlan(
        amounts,
        input.investmentPercent ?? current.settings.investmentPercent ?? 0,
        split,
      ),
    };
  }

  async function overview(userId: string) {
    const current = await position.position(userId);
    const [healthScore, budgetList, activity] = await Promise.all([
      health.forPosition(userId, current),
      budgets.list(userId),
      bucketActivity(userId, current),
    ]);

    const { pool, remaining } = presentSafeToSpend(current).inputs;

    const emergencyGoal = current.goals.find((goal) => goal.kind === 'EMERGENCY') ?? null;
    const saved = emergencySaved(current);
    const monthlySpending = current.history.monthlySpending;
    const months = monthlySpending > 0 ? oneDecimal(saved / monthlySpending) : null;
    const share =
      current.income.expected > 0
        ? oneDecimal((current.obligations.total / current.income.expected) * 100)
        : null;
    const behind = current.goals.find((goal) => goal.status === 'BEHIND');

    const monthlyBudgeted = sumMoney(
      budgetList.budgets.map((budget) =>
        budget.period === 'MONTHLY'
          ? budget.amount
          : toNumber(
              divRound(BigInt(budget.amount) * BigInt(WEEKS_PER_YEAR), BigInt(MONTHS_PER_YEAR)),
            ),
      ),
    );

    const { buckets, amounts } = presentBuckets(current, activity);
    return {
      currency: current.currency,
      period: {
        start: current.period.start.toISOString(),
        end: current.period.end.toISOString(),
        salaryDay: current.salaryDay,
        daysLeft: current.daysLeft,
      },
      settings: { ...current.settings, investmentSplit: current.settings.investmentSplit ?? null },
      strategies: (['RULE_50_30_20', 'PAY_YOURSELF_FIRST'] as const).map((code) => {
        const split = splitFor(code, current.settings.savingsPercent);
        const shared = bucketAmounts(current.income.expected, {
          ...split,
          investments: 0,
          debts: 0,
        });
        return {
          code,
          split,
          amounts: {
            essentials: shared.essentials,
            wants: shared.wants,
            savings: shared.savings,
          },
        };
      }),
      income: {
        expected: current.income.expected,
        source: current.income.source,
        received: current.income.received,
      },
      obligations: {
        total: current.obligations.total,
        paid: current.obligations.paid,
        unpaid: current.obligations.unpaid,
        percentOfIncome: share,
      },
      goals: {
        plannedMonthly: current.goalsPlanned,
        items: current.goals
          .filter((goal) => (current.goalAllocations.get(goal.id) ?? 0) > 0)
          .map((goal) => ({
            goalId: goal.id,
            name: goal.name,
            icon: goal.icon,
            tone: goal.tone,
            monthlyContribution: current.goalAllocations.get(goal.id) ?? 0,
            status: goal.status,
          })),
      },
      budgets: { count: budgetList.budgets.length, monthlyTotal: monthlyBudgeted },
      discretionary: { pool, spent: current.spending.discretionary, remaining },
      buckets,
      investment: investmentPlan(
        amounts,
        current.settings.investmentPercent ?? 0,
        current.settings.investmentSplit ?? null,
      ),
      emergency: {
        goalId: emergencyGoal?.id ?? null,
        saved,
        target: emergencyGoal?.targetAmount ?? null,
        months,
        targetMonths: current.settings.emergencyMonths,
        monthlySpending,
        spendingMonths: current.history.spendingPeriods,
        recommendedTarget: toNumber(
          BigInt(monthlySpending) * BigInt(current.settings.emergencyMonths),
        ),
        etaDate: emergencyGoal?.etaDate ?? null,
      },
      timeline: presentTimeline(current, pool),
      health: healthScore,
      insights: insightsFor(
        {
          hasIncome: current.income.expected > 0,
          overspent: Math.max(0, -remaining),
          emergencyMonths: months,
          emergencyTargetMonths: current.settings.emergencyMonths,
          overBudgets: budgetList.budgets.filter((budget) => budget.status === 'OVER').length,
          behindGoal: behind?.name ?? null,
          obligationsShare: share,
          remaining,
          daysLeft: current.daysLeft,
        },
        asLocale(current.locale),
      ),
    };
  }

  async function todaySafeToSpend(userId: string) {
    return presentSafeToSpend(await position.position(userId));
  }

  return { overview, updateSettings, preview, todaySafeToSpend };
}

export function presentSafeToSpend(current: Position) {
  const result = safeToSpend({
    expectedIncome: current.income.expected,
    obligations: current.obligations.total,
    goalContributions: current.goalsPlanned,
    reservations: current.reservations,
    spentBeforeToday: current.spending.discretionaryBeforeToday,
    spentToday: current.spending.discretionaryToday,
    daysLeft: current.daysLeft,
  });
  return {
    currency: current.currency,
    period: {
      start: current.period.start.toISOString(),
      end: current.period.end.toISOString(),
      salaryDay: current.salaryDay,
      daysLeft: current.daysLeft,
    },
    availableToday: result.availableToday,
    dailyAllowance: result.dailyAllowance,
    spentToday: current.spending.discretionaryToday,
    status: result.status,
    inputs: {
      expectedIncome: current.income.expected,
      incomeSource: current.income.source,
      obligationsTotal: current.obligations.total,
      obligationsUnpaid: current.obligations.unpaid,
      goalContributions: current.goalsPlanned,
      reservations: current.reservations,
      pool: result.pool,
      spentThisPeriod: current.spending.discretionary,
      remaining: result.remaining,
      overspent: result.overspent,
    },
  };
}

export type PlanService = ReturnType<typeof createPlanService>;
