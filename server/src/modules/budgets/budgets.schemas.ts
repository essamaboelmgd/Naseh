import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema } from '../../lib/money.js';
import { categoryRefSchema } from '../categories/categories.schemas.js';
import { transactionSchema } from '../transactions/transactions.schemas.js';

export const budgetPeriod = z.enum(['WEEKLY', 'MONTHLY']);
export const budgetStatus = z.enum(['ON_TRACK', 'NEAR', 'OVER']);

const periodRange = z.object({ start: isoDate, end: isoDate });

export const budgetSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    amount: z.number().int().describe('Limit per period, piastres'),
    period: budgetPeriod.describe('MONTHLY follows the salary-day month; WEEKLY starts Saturday'),
    categories: z.array(categoryRefSchema),
    alertPercent: z.number().int(),
    archived: z.boolean(),
    createdAt: isoDate,
    range: periodRange.describe('The current period, end exclusive'),
    spent: z.number().int(),
    remaining: z.number().int().describe('Negative once over the limit'),
    percent: z.number().int().describe('Can exceed 100'),
    status: budgetStatus,
    daysLeft: z.number().int().describe('Including today'),
    dailyAllowance: z.number().int().describe('What is left, spread over the days left'),
    previousSpent: z.number().int().describe('The whole previous period'),
  })
  .meta({ id: 'Budget' });

export const budgetListResponse = z
  .object({
    budgets: z.array(budgetSchema),
    summary: z.object({
      totalBudgeted: z.number().int(),
      totalSpent: z.number().int(),
      dailyAllowance: z
        .number()
        .int()
        .describe('Sum of the active budgets daily allowances: what is left over the days left'),
    }),
  })
  .meta({ id: 'BudgetList' });

export const budgetDetailResponse = z
  .object({
    budget: budgetSchema,
    history: z
      .array(
        z.object({
          start: isoDate,
          end: isoDate,
          spent: z.number().int(),
          amount: z.number().int(),
        }),
      )
      .describe('The last 6 periods, oldest first, ending with the current one'),
    transactions: z
      .array(transactionSchema)
      .describe('Up to 20 latest transactions counted in the current period'),
  })
  .meta({ id: 'BudgetDetail' });

export const listBudgetsQuery = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

const fields = {
  name: z.string().trim().min(2).max(40),
  amount: amountSchema,
  period: budgetPeriod,
  categoryIds: z.array(z.uuid()).min(1).max(30),
  alertPercent: z.number().int().min(1).max(100),
};

export const createBudgetBody = z
  .object({
    name: fields.name,
    amount: fields.amount,
    period: fields.period,
    categoryIds: fields.categoryIds.describe('Expense categories; a parent includes its children'),
    alertPercent: fields.alertPercent.default(80),
  })
  .meta({ id: 'CreateBudget' });

export const updateBudgetBody = z
  .object({
    name: fields.name.optional(),
    amount: fields.amount.optional(),
    period: fields.period.optional(),
    categoryIds: fields.categoryIds.optional(),
    alertPercent: fields.alertPercent.optional(),
    archived: z.boolean().optional(),
  })
  .meta({ id: 'UpdateBudget' });
