import { addLocalDays, dateKey } from '../../lib/period.js';
import { divRound, sumMoney, toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import type { z } from 'zod';
import type { BudgetService } from '../budgets/budgets.service.js';
import { asLocale } from '../health/messages.js';
import { emergencySaved, type HealthService } from '../health/health.service.js';
import { insightsFor } from './insights.js';
import type { Position, PositionService } from './position.js';
import { safeToSpend } from './safe-to-spend.js';
import { splitFor } from './strategies.js';
import type { updatePlanBody } from './plan.schemas.js';

type UpdateInput = z.output<typeof updatePlanBody>;

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

function presentBuckets(current: Position) {
  const split =
    current.settings.allocation ??
    splitFor(current.settings.strategy, current.settings.savingsPercent);
  const income = current.income.expected;
  const amounts = (['essentials', 'wants', 'savings'] as const).map((key) => ({
    key,
    numerator: BigInt(income) * BigInt(split[key]),
  }));
  const planned = new Map(amounts.map(({ key, numerator }) => [key, numerator / 100n]));
  const leftover = BigInt(income) - [...planned.values()].reduce((sum, amount) => sum + amount, 0n);
  amounts.sort((a, b) => Number((b.numerator % 100n) - (a.numerator % 100n)));
  for (const { key } of amounts.slice(0, Number(leftover)))
    planned.set(key, (planned.get(key) ?? 0n) + 1n);
  const essentials = toNumber(planned.get('essentials'));
  const wants = toNumber(planned.get('wants'));
  const savings = toNumber(planned.get('savings'));
  const over = (spent: number, planned: number) =>
    spent > planned ? ('OVER' as const) : ('ON_TRACK' as const);
  return [
    {
      key: 'ESSENTIALS' as const,
      percent: split.essentials,
      planned: essentials,
      spent: current.spending.essentials,
      status: over(current.spending.essentials, essentials),
    },
    {
      key: 'WANTS' as const,
      percent: split.wants,
      planned: wants,
      spent: current.spending.wants,
      status: over(current.spending.wants, wants),
    },
    {
      key: 'SAVINGS' as const,
      percent: split.savings,
      planned: savings,
      spent: current.contributed,
      status: current.contributed >= savings ? ('ON_TRACK' as const) : ('BEHIND' as const),
    },
  ];
}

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
          title: event.title,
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
    title: item.name,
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
          }),
      ...(input.investmentPercent === undefined
        ? {}
        : { investmentPercent: input.investmentPercent }),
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

  async function overview(userId: string) {
    const current = await position.position(userId);
    const [healthScore, budgetList] = await Promise.all([
      health.forPosition(userId, current),
      budgets.list(userId),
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

    const buckets = presentBuckets(current);
    const savings = buckets.find(({ key }) => key === 'SAVINGS')?.planned ?? 0;
    const percentOfSavings = current.settings.investmentPercent ?? 0;
    const investment = toNumber((BigInt(savings) * BigInt(percentOfSavings)) / 100n);
    return {
      currency: current.currency,
      period: {
        start: current.period.start.toISOString(),
        end: current.period.end.toISOString(),
        salaryDay: current.salaryDay,
        daysLeft: current.daysLeft,
      },
      settings: current.settings,
      strategies: (['RULE_50_30_20', 'PAY_YOURSELF_FIRST'] as const).map((code) => ({
        code,
        split: splitFor(code, current.settings.savingsPercent),
      })),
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
      investment: { percentOfSavings, planned: investment, remainingSavings: savings - investment },
      emergency: {
        goalId: emergencyGoal?.id ?? null,
        saved,
        target: emergencyGoal?.targetAmount ?? null,
        months,
        targetMonths: current.settings.emergencyMonths,
        monthlySpending,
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

  return { overview, updateSettings, todaySafeToSpend };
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
