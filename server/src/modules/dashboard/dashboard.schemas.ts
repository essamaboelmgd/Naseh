import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { accountListResponse } from '../accounts/accounts.schemas.js';
import { budgetSchema } from '../budgets/budgets.schemas.js';
import { goalSchema } from '../goals/goals.schemas.js';
import { safeToSpendSchema } from '../plan/plan.schemas.js';
import { recurringSchema } from '../recurring/recurring.schemas.js';
import { categoryRefSchema } from '../categories/categories.schemas.js';
import { transactionSchema } from '../transactions/transactions.schemas.js';

const comparison = z.object({
  total: z.number().int(),
  previous: z.number().int().describe('Last month, up to the same point in the month'),
  changePercent: z.number().int().nullable(),
});

export const dashboardSchema = z
  .object({
    currency: z.string(),
    period: z.object({ start: isoDate, end: isoDate, salaryDay: z.number().int() }),
    spending: comparison,
    income: comparison,
    net: z
      .object({ total: z.number().int(), previous: z.number().int() })
      .describe('Income minus spending, this month and last month up to the same point'),
    daily: z
      .array(
        z.object({
          date: z.string(),
          spending: z.number().int(),
          income: z.number().int(),
          daySpending: z.number().int(),
          dayIncome: z.number().int(),
          dayNet: z.number().int(),
        }),
      )
      .describe('Running totals for each day of this month so far'),
    topCategories: z.array(
      z.object({ category: categoryRefSchema, total: z.number().int(), share: z.number() }),
    ),
    accounts: accountListResponse,
    recent: z.array(transactionSchema),
    upcoming: z.array(recurringSchema).describe('The next 5 payments to make, overdue first'),
    budgets: z.array(budgetSchema).describe('Up to 3 budgets that are the most used'),
    debts: z
      .object({
        lent: z.number().int(),
        borrowed: z.number().int(),
        net: z.number().int(),
        overdueCount: z.number().int(),
      })
      .describe('Outstanding debts in the main currency'),
    goals: z.array(goalSchema).describe('Up to 3 goals, unfinished first'),
    safeToSpend: safeToSpendSchema,
  })
  .meta({ id: 'Dashboard' });
