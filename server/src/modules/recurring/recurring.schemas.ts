import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema } from '../../lib/money.js';
import { categoryRefSchema } from '../categories/categories.schemas.js';
import { accountRefSchema, transactionSchema } from '../transactions/transactions.schemas.js';

export const recurringKind = z.enum(['BILL', 'SUBSCRIPTION', 'INSTALLMENT']);
export const recurringFrequency = z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']);
export const recurringStatus = z.enum(['UPCOMING', 'DUE_SOON', 'OVERDUE', 'FINISHED']);
const occurrenceStatus = z.enum(['PAID', 'PAID_OUTSIDE', 'SKIPPED']);

export const occurrenceSchema = z
  .object({
    id: z.uuid(),
    dueDate: z.iso.date(),
    status: occurrenceStatus,
    amount: z.number().int(),
    transactionId: z.uuid().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'RecurringOccurrence' });

const installmentSchema = z.object({
  paidCount: z.number().int().describe('Paid here or outside; skipped ones do not count'),
  remainingCount: z.number().int(),
  remainingAmount: z.number().int(),
  progressPercent: z.number().int(),
});

export const recurringRefSchema = z
  .object({ id: z.uuid(), kind: recurringKind, name: z.string() })
  .meta({ id: 'RecurringRef' });

export const recurringSchema = z
  .object({
    id: z.uuid(),
    kind: recurringKind,
    name: z.string(),
    amount: z.number().int().describe('Piastres'),
    currency: z.string(),
    account: z.union([accountRefSchema, z.null()]),
    category: z.union([categoryRefSchema, z.null()]),
    frequency: recurringFrequency,
    nextDueDate: z.iso.date().describe('Cairo calendar day'),
    remindDaysBefore: z.number().int(),
    note: z.string().nullable(),
    totalInstallments: z.number().int().nullable(),
    archived: z.boolean(),
    finished: z.boolean(),
    createdAt: isoDate,
    daysUntilDue: z.number().int().describe('Negative when overdue'),
    status: recurringStatus,
    monthlyEquivalent: z.number().int(),
    installment: z.union([installmentSchema, z.null()]),
    lastOccurrence: z.union([occurrenceSchema, z.null()]),
  })
  .meta({ id: 'Recurring' });

export const recurringListResponse = z
  .object({
    items: z.array(recurringSchema),
    summary: z.object({
      paidThisMonth: z
        .number()
        .int()
        .describe('EGP occurrences due this calendar month and paid, here or outside'),
      paidCount: z.number().int().describe('How many occurrences paidThisMonth adds up'),
      monthlyTotal: z.number().int().describe('EGP payments only, finished ones left out'),
      overdueCount: z.number().int(),
      dueThisWeek: z.number().int().describe('Due in the next 7 days, today included'),
    }),
  })
  .meta({ id: 'RecurringList' });

export const recurringDetailResponse = z
  .object({ recurring: recurringSchema, occurrences: z.array(occurrenceSchema) })
  .meta({ id: 'RecurringDetail' });

export const recurringActionResponse = z
  .object({
    recurring: recurringSchema,
    occurrence: z.union([occurrenceSchema, z.null()]),
    transaction: z.union([transactionSchema, z.null()]),
  })
  .meta({ id: 'RecurringAction' });

export const calendarResponse = z
  .object({
    items: z.array(
      z.object({
        date: z.iso.date(),
        recurring: recurringRefSchema,
        amount: z.number().int(),
        currency: z.string(),
      }),
    ),
  })
  .meta({ id: 'RecurringCalendar' });

export const suggestionsResponse = z
  .object({
    items: z.array(
      z.object({
        name: z.string(),
        amount: z.number().int().describe('Median of the matching payments'),
        currency: z.string(),
        frequency: recurringFrequency,
        accountId: z.uuid(),
        categoryId: z.uuid().nullable(),
        lastPaidAt: isoDate,
        nextDueDate: z.iso.date(),
        occurrences: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'RecurringSuggestions' });

export const listRecurringQuery = z.object({ kind: recurringKind.optional() });

export const calendarQuery = z.object({ from: z.iso.date(), to: z.iso.date() });

const fields = {
  name: z.string().trim().min(1).max(60),
  amount: amountSchema,
  currency: currencySchema,
  accountId: z.uuid().nullable(),
  categoryId: z.uuid().nullable(),
  frequency: recurringFrequency,
  nextDueDate: z.iso.date(),
  remindDaysBefore: z.number().int().min(0).max(30),
  note: z.string().trim().max(280).nullable(),
  totalInstallments: z.number().int().min(1).max(600),
};

export const createRecurringBody = z
  .object({
    kind: recurringKind,
    name: fields.name,
    amount: fields.amount,
    currency: fields.currency.optional().describe("Defaults to the account's currency, else EGP"),
    accountId: fields.accountId.optional(),
    categoryId: fields.categoryId.optional().describe('An expense category'),
    frequency: fields.frequency,
    nextDueDate: fields.nextDueDate,
    remindDaysBefore: fields.remindDaysBefore.default(2),
    note: fields.note.optional(),
    totalInstallments: fields.totalInstallments.optional().describe('Required for installments'),
  })
  .meta({ id: 'CreateRecurring' });

export const updateRecurringBody = z
  .object({
    name: fields.name.optional(),
    amount: fields.amount.optional(),
    currency: fields.currency.optional(),
    accountId: fields.accountId.optional(),
    categoryId: fields.categoryId.optional(),
    frequency: fields.frequency.optional(),
    nextDueDate: fields.nextDueDate.optional(),
    remindDaysBefore: fields.remindDaysBefore.optional(),
    note: fields.note.optional(),
    totalInstallments: fields.totalInstallments.optional(),
    archived: z.boolean().optional(),
  })
  .meta({ id: 'UpdateRecurring' });

export const payRecurringBody = z
  .object({
    accountId: z.uuid().optional().describe('Defaults to the payment account'),
    amount: amountSchema.optional().describe('Defaults to the payment amount'),
    occurredAt: isoDate.optional().describe('Defaults to now'),
  })
  .meta({ id: 'PayRecurring' });
