import { z } from 'zod';
import { hasChanges, isoDate } from '../../lib/http/schemas.js';
import { MAX_AMOUNT, amountSchema, currencySchema } from '../../lib/money.js';
import { personRefSchema } from '../people/people.schemas.js';
import { accountRefSchema } from '../transactions/transactions.schemas.js';

export const debtDirection = z.enum(['LENT', 'BORROWED']);
export const debtStatus = z.enum(['OPEN', 'PARTIAL', 'SETTLED', 'OVERDUE']);

const title = z.string().trim().min(1).max(60);
const note = z.string().trim().max(280).nullable();
const groupName = z.string().trim().min(1).max(40).nullable();
const dueAt = z
  .union([z.iso.date(), isoDate])
  .nullable()
  .describe('A date (the whole day counts) or a date and time');

export const paymentSchema = z
  .object({
    id: z.uuid(),
    amount: z.number().int(),
    occurredAt: isoDate,
    account: z.union([accountRefSchema, z.null()]),
    transactionId: z.uuid().nullable(),
    note: z.string().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'DebtPayment' });

export const debtSchema = z
  .object({
    id: z.uuid(),
    person: personRefSchema,
    direction: debtDirection.describe('LENT: they owe the user. BORROWED: the user owes them'),
    amount: z.number().int().describe('Piastres'),
    currency: z.string(),
    title: z.string(),
    note: z.string().nullable(),
    occurredAt: isoDate,
    dueAt: isoDate.nullable(),
    account: z.union([accountRefSchema, z.null()]),
    transactionId: z.uuid().nullable(),
    groupName: z.string().nullable(),
    includeInNetWorth: z.boolean(),
    paid: z.number().int(),
    remaining: z.number().int(),
    status: debtStatus,
    daysUntilDue: z.number().int().nullable().describe('Negative once overdue'),
    createdAt: isoDate,
  })
  .meta({ id: 'Debt' });

export const debtDetailSchema = debtSchema
  .extend({ payments: z.array(paymentSchema) })
  .meta({ id: 'DebtDetail' });

export const debtSummarySchema = z
  .object({
    currency: z.string(),
    lent: z.number().int().describe('Still owed to the user, in the main currency'),
    borrowed: z.number().int().describe('Still owed by the user, in the main currency'),
    net: z.number().int(),
    overdueCount: z.number().int(),
    highDebt: z
      .boolean()
      .describe('Borrowed debt is more than half of the positive account balances'),
  })
  .meta({ id: 'DebtSummary' });

export const debtListResponse = z
  .object({ items: z.array(debtSchema), summary: debtSummarySchema })
  .meta({ id: 'DebtList' });

export const listDebtsQuery = z.object({
  direction: debtDirection.optional(),
  status: debtStatus.optional(),
  personId: z.uuid().optional(),
  group: z.string().trim().min(1).max(40).optional(),
});

export const createDebtBody = z
  .object({
    personId: z.uuid(),
    direction: debtDirection,
    amount: amountSchema,
    currency: currencySchema.optional().describe("Defaults to the account's currency, else EGP"),
    title,
    note: note.optional(),
    occurredAt: isoDate.optional().describe('Defaults to now'),
    dueAt: dueAt.optional(),
    accountId: z
      .uuid()
      .nullish()
      .describe('The account the money left (LENT) or entered (BORROWED)'),
    groupName: groupName.optional(),
    includeInNetWorth: z.boolean().optional(),
  })
  .meta({ id: 'CreateDebt' });

export const updateDebtBody = z
  .object({
    title: title.optional(),
    note: note.optional(),
    dueAt: dueAt.optional(),
    groupName: groupName.optional(),
    includeInNetWorth: z.boolean().optional(),
    amount: amountSchema.optional().describe('Not below what was already paid'),
  })
  .meta({ id: 'UpdateDebt' });

export const payDebtBody = z
  .object({
    amount: z.number().int().positive().max(MAX_AMOUNT).optional().describe('Defaults to the rest'),
    accountId: z.uuid().nullish(),
    occurredAt: isoDate.optional(),
    note: note.optional(),
  })
  .meta({ id: 'PayDebt' });

export const updatePaymentBody = z
  .object({
    amount: amountSchema.optional().describe('At most what the other payments leave'),
    accountId: z
      .uuid()
      .nullable()
      .optional()
      .describe('Moves the money to another account; null keeps the payment without an account'),
    occurredAt: isoDate.optional(),
    note: note.optional(),
  })
  .refine(hasChanges, 'Provide at least one field')
  .meta({ id: 'UpdateDebtPayment' });

export const paymentParams = z.object({ id: z.uuid(), paymentId: z.uuid() });

export const settleDebtsBody = z
  .object({ ids: z.array(z.uuid()).min(1).max(100), accountId: z.uuid().nullish() })
  .meta({ id: 'SettleDebts' });

export const settlePersonBody = z
  .object({ direction: debtDirection, accountId: z.uuid().nullish() })
  .meta({ id: 'SettlePerson' });

export const settleResponse = z
  .object({
    count: z.number().int().describe('Debts that received a payment'),
    totals: z.array(z.object({ currency: z.string(), total: z.number().int() })),
  })
  .meta({ id: 'SettleResult' });

export const debtGroupsResponse = z
  .object({
    groups: z.array(
      z.object({
        name: z.string(),
        lent: z.number().int(),
        borrowed: z.number().int(),
        count: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'DebtGroups' });
