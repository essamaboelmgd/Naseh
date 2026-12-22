import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema } from '../../lib/money.js';
import { goalSchema } from '../goals/goals.schemas.js';
import { healthSchema } from '../health/health.schemas.js';
import { INVESTMENT_KINDS, investmentSplitSchema } from './allocation.js';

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
const allocationTotal = (value: Record<string, number>) =>
  Object.values(value).reduce((sum, percent) => sum + percent, 0) === 100;
const customAllocation = z
  .strictObject({
    essentials: percentage.describe('Needs: food, rent, bills, transport'),
    wants: percentage.describe('Personal spending'),
    savings: percentage,
    investments: percentage.default(0),
    debts: percentage.default(0).describe('Paying back what the user borrowed'),
  })
  .refine(allocationTotal, 'Allocation must add up to 100');
const allocationOut = z.object({
  essentials: z.number().int(),
  wants: z.number().int(),
  savings: z.number().int(),
  investments: z.number().int(),
  debts: z.number().int(),
});
const investmentKind = z.enum(INVESTMENT_KINDS);
const investmentShareOut = z.object({ kind: investmentKind, percent: z.number().int() });
const investmentLine = investmentShareOut.extend({ amount: money });
const investmentOut = z.object({
  source: z
    .enum(['INVESTMENTS_BUCKET', 'SAVINGS_SHARE'])
    .describe('The investments bucket of a custom split, or a share of the savings bucket'),
  percentOfSavings: percentage.describe('Used when source is SAVINGS_SHARE'),
  planned: money,
  remainingSavings: money,
  split: z.array(investmentLine).describe('planned shared out by investmentSplit; empty if unset'),
});
const bucketKey = z.enum(['ESSENTIALS', 'WANTS', 'SAVINGS', 'INVESTMENTS', 'DEBTS']);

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
  key: bucketKey.describe('INVESTMENTS and DEBTS appear only when their share is above 0'),
  percent: z.number().int(),
  planned: money,
  spent: money.describe(
    'SAVINGS: net deposits into goals; INVESTMENTS: buys; DEBTS: repayments of borrowed money',
  ),
  status: z.enum(['ON_TRACK', 'OVER', 'BEHIND']),
});

const timelineEntry = z.object({
  type: z.enum(['INCOME', 'GOALS', 'OBLIGATION', 'LEFTOVER']),
  date: z.iso.date().nullable(),
  title: z
    .string()
    .nullable()
    .describe('Name of the bill or income; null for GOALS, LEFTOVER, expected or untitled income'),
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
      allocation: allocationOut.nullable().optional(),
      investmentPercent: percentage
        .optional()
        .describe('Percentage of the savings allocation earmarked for investment'),
      investmentSplit: z
        .array(investmentShareOut)
        .nullable()
        .describe('How investment money is shared across kinds; null when not split'),
      expectedIncome: money.nullable().describe('Set by the user; null means derive it'),
      emergencyMonths: z
        .number()
        .int()
        .describe('Months of spending the emergency fund should cover'),
    }),
    strategies: z.array(
      z.object({ code: strategyCode, split, amounts: split.describe('split applied to income') }),
    ),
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
    investment: investmentOut,
    emergency: z.object({
      goalId: z.uuid().nullable(),
      saved: money,
      target: money.nullable().describe('The emergency goal target'),
      months: z.number().nullable().describe('Months of spending the fund covers'),
      targetMonths: z.number().int(),
      monthlySpending: money.describe('Average spending of earlier periods'),
      spendingMonths: z
        .number()
        .int()
        .describe('Earlier periods averaged into monthlySpending; 0 means this period so far'),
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
    investmentSplit: investmentSplitSchema.nullable().optional(),
    expectedIncome: amountSchema.nullable().optional(),
    emergencyMonths: z.number().int().min(1).max(24).optional(),
  })
  .meta({ id: 'UpdatePlan' });

export const previewPlanBody = z
  .object({
    allocation: customAllocation,
    investmentPercent: percentage.optional(),
    investmentSplit: investmentSplitSchema.nullable().optional(),
  })
  .meta({ id: 'PlanPreviewRequest' });

export const planPreviewSchema = z
  .object({
    currency: z.string(),
    income: money.describe('The expected income the plan uses'),
    buckets: z.array(z.object({ key: bucketKey, percent: z.number().int(), planned: money })),
    investment: investmentOut,
  })
  .meta({ id: 'PlanPreview' });
