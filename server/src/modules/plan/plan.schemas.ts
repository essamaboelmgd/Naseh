import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema } from '../../lib/money.js';
import { goalSchema } from '../goals/goals.schemas.js';
import { healthSchema } from '../health/health.schemas.js';

const strategyCode = z.enum(['RULE_50_30_20', 'PAY_YOURSELF_FIRST']);
const incomeSource = z.enum(['PLAN', 'PREVIOUS_PERIOD', 'RECEIVED', 'NONE']);
const money = z.number().int().describe('Piastres');
const period = z.object({ start: isoDate, end: isoDate, salaryDay: z.number().int() });

const split = z.object({
  essentials: z.number().int(),
  wants: z.number().int(),
  savings: z.number().int(),
});

const percentage = z.number().int().min(0).max(100);
const customAllocation = z
  .strictObject({ essentials: percentage, wants: percentage, savings: percentage })
  .refine(
    (value) => value.essentials + value.wants + value.savings === 100,
    'Allocation must add up to 100',
  );

export const safeToSpendSchema = z
  .object({
    currency: z.string(),
    period: period.extend({
      daysLeft: z.number().int().describe('Including today, never below 1'),
    }),
    availableToday: money.describe('What is left to spend today, never negative'),
    dailyAllowance: money.describe("Today's share: what was left this morning over the days left"),
    spentToday: money,
    status: z
      .enum(['OK', 'TODAY_USED', 'OVER', 'NO_INCOME'])
      .describe('OVER: the whole period budget is used up; NO_INCOME: no income to plan with'),
    inputs: z.object({
      expectedIncome: money,
      incomeSource,
      obligationsTotal: money.describe('Payments due this period, paid or not'),
      obligationsUnpaid: money,
      goalContributions: money.describe('Planned monthly contributions to unfinished goals'),
      reservations: money.describe(
        'Earmarked appointments in this period, without moving account balances',
      ),
      pool: money.describe(
        'expectedIncome minus obligations, goal contributions and reservations; may be negative',
      ),
      spentThisPeriod: money.describe(
        'Everyday spending: expenses that are not obligation payments',
      ),
      remaining: money.describe('pool minus spentThisPeriod; negative when over'),
      overspent: money,
    }),
  })
  .meta({ id: 'SafeToSpend' });

const bucket = z.object({
  key: z.enum(['ESSENTIALS', 'WANTS', 'SAVINGS']),
  percent: z.number().int(),
  planned: money,
  spent: money.describe('For SAVINGS: net deposits into goals this period'),
  status: z.enum(['ON_TRACK', 'OVER', 'BEHIND']),
});

const timelineEntry = z.object({
  type: z.enum(['INCOME', 'GOALS', 'OBLIGATION', 'LEFTOVER']),
  date: z.iso.date().nullable(),
  title: z.string().nullable().describe('Name of the bill or income; null for GOALS and LEFTOVER'),
  amount: z.number().int().describe('Positive in, negative out; LEFTOVER is the planned pool'),
  status: z.enum(['DONE', 'PENDING', 'OVERDUE', 'EXPECTED']),
  kind: z.enum(['BILL', 'SUBSCRIPTION', 'INSTALLMENT']).nullable(),
  recurringId: z.uuid().nullable(),
});

export const planSchema = z
  .object({
    currency: z.string(),
    period: period.extend({ daysLeft: z.number().int() }),
    settings: z.object({
      strategy: strategyCode,
      savingsPercent: z.number().int().describe('Used by PAY_YOURSELF_FIRST'),
      allocation: customAllocation.nullable().optional(),
      investmentPercent: percentage
        .optional()
        .describe('Percentage of the savings allocation earmarked for investment'),
      expectedIncome: money.nullable().describe('Set by the user; null means derive it'),
      emergencyMonths: z
        .number()
        .int()
        .describe('Months of spending the emergency fund should cover'),
    }),
    strategies: z.array(z.object({ code: strategyCode, split })),
    income: z.object({ expected: money, source: incomeSource, received: money }),
    obligations: z.object({
      total: money,
      paid: money,
      unpaid: money,
      percentOfIncome: z.number().nullable(),
    }),
    goals: z.object({
      plannedMonthly: money,
      items: z.array(
        z.object({
          goalId: z.uuid(),
          name: z.string(),
          icon: goalSchema.shape.icon,
          tone: goalSchema.shape.tone,
          monthlyContribution: money,
          status: goalSchema.shape.status,
        }),
      ),
    }),
    budgets: z.object({
      count: z.number().int(),
      monthlyTotal: money.describe('Active budgets, weekly ones converted to a month'),
    }),
    discretionary: z.object({
      pool: money.describe('Income minus obligations minus goal contributions'),
      spent: money,
      remaining: money,
    }),
    buckets: z.array(bucket),
    investment: z
      .object({ percentOfSavings: percentage, planned: money, remainingSavings: money })
      .optional(),
    emergency: z.object({
      goalId: z.uuid().nullable(),
      saved: money,
      target: money.nullable().describe('The emergency goal target'),
      months: z.number().nullable().describe('Months of spending the fund covers'),
      targetMonths: z.number().int(),
      monthlySpending: money,
      recommendedTarget: money.describe('targetMonths of average monthly spending'),
      etaDate: z.iso.date().nullable(),
    }),
    timeline: z.array(timelineEntry),
    health: healthSchema,
    insights: z.array(z.object({ code: z.string(), text: z.string() })),
  })
  .meta({ id: 'FinancialPlan' });

export const updatePlanBody = z
  .object({
    strategy: strategyCode.optional(),
    savingsPercent: z.number().int().min(1).max(90).optional(),
    allocation: customAllocation.nullable().optional(),
    investmentPercent: percentage.optional(),
    expectedIncome: amountSchema.nullable().optional(),
    emergencyMonths: z.number().int().min(1).max(24).optional(),
  })
  .meta({ id: 'UpdatePlan' });
