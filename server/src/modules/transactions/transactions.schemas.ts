import { z } from 'zod';
import { isoDate, pagination } from '../../lib/http/schemas.js';
import { MAX_AMOUNT, amountSchema } from '../../lib/money.js';
import { accountKind } from '../accounts/accounts.schemas.js';
import { categoryRefSchema } from '../categories/categories.schemas.js';

export const transactionType = z.enum([
  'EXPENSE',
  'INCOME',
  'TRANSFER',
  'REFUND',
  'ADJUSTMENT',
  'DEBT_OUT',
  'DEBT_IN',
]);
const recordableType = z.enum(['EXPENSE', 'INCOME', 'TRANSFER']);

export const accountRefSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    kind: accountKind,
    institution: z.string().nullable(),
    numberLast4: z.string().nullable().describe('Last four digits of the account or card number'),
    currency: z.string(),
  })
  .meta({ id: 'AccountRef' });

export const debtRefSchema = z
  .object({
    id: z.uuid(),
    personName: z.string(),
    direction: z.enum(['LENT', 'BORROWED']),
  })
  .meta({ id: 'DebtRef' });

export const transactionSchema = z
  .object({
    id: z.uuid(),
    type: transactionType,
    amount: z
      .number()
      .int()
      .describe('Piastres. Positive, except an ADJUSTMENT whose sign is the change'),
    fee: z.number().int(),
    toAmount: z.number().int().nullable().describe('Set when a transfer changes currency'),
    currency: z.string(),
    account: accountRefSchema,
    toAccount: z.union([accountRefSchema, z.null()]),
    category: z.union([categoryRefSchema, z.null()]),
    debt: z
      .union([debtRefSchema, z.null()])
      .describe('Set on DEBT_OUT and DEBT_IN: the debt that moved this money'),
    managedBy: z
      .enum(['DEBT', 'RECURRING', 'SPLIT'])
      .nullable()
      .describe(
        'What created this transaction. When set it cannot be deleted here: undo the debt or its payment, the bill payment, or delete the split',
      ),
    title: z.string().nullable(),
    note: z.string().nullable(),
    occurredAt: isoDate,
    source: z.enum(['MANUAL']),
    excludeFromStats: z.boolean(),
    refundOfId: z.uuid().nullable(),
    refundedAmount: z.number().int(),
    createdAt: isoDate,
  })
  .meta({ id: 'Transaction' });

export const totalsSchema = z
  .object({
    currency: z.string(),
    income: z.number().int(),
    spending: z.number().int().describe('Expenses and transfer fees, minus refunds'),
    net: z.number().int(),
  })
  .meta({ id: 'Totals' });

export const dayTotalsSchema = z
  .object({
    date: z.iso.date().describe('Cairo calendar day'),
    income: z.number().int(),
    spending: z.number().int().describe('Expenses and transfer fees, minus refunds'),
    net: z.number().int().describe('Income minus spending; transfers and debt movements excluded'),
  })
  .meta({ id: 'DayTotals' });

export const transactionPageSchema = z
  .object({
    items: z.array(transactionSchema),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    totals: totalsSchema.describe('For every match, not just this page, in the main currency'),
    days: z
      .array(dayTotalsSchema)
      .describe(
        'One entry per day on this page, newest first: the whole day, in the main currency',
      ),
    history: z.object({
      limitedFrom: isoDate.nullable().describe('Older transactions need a plan with full history'),
      hiddenCount: z.number().int(),
    }),
  })
  .meta({ id: 'TransactionPage' });

const optionalAmount = z.coerce.number().int().nonnegative().max(MAX_AMOUNT).optional();

export const listTransactionsQuery = pagination.extend({
  from: isoDate.optional(),
  to: isoDate.optional(),
  accountId: z.uuid().optional(),
  categoryId: z.uuid().optional().describe('Includes its subcategories'),
  type: transactionType.optional(),
  q: z.string().trim().min(1).max(60).optional().describe('Title, note, category or amount'),
  minAmount: optionalAmount,
  maxAmount: optionalAmount,
});

const title = z.string().trim().max(60).nullable();
const note = z.string().trim().max(280).nullable();

export const createTransactionBody = z
  .object({
    type: recordableType,
    accountId: z.uuid(),
    toAccountId: z.uuid().nullish(),
    amount: amountSchema,
    toAmount: amountSchema.nullish(),
    fee: z.number().int().nonnegative().max(MAX_AMOUNT).optional(),
    categoryId: z.uuid().nullish(),
    title: title.optional(),
    note: note.optional(),
    occurredAt: isoDate.optional().describe('Defaults to now'),
    excludeFromStats: z.boolean().optional(),
  })
  .meta({ id: 'CreateTransaction' });

export const updateTransactionBody = createTransactionBody
  .omit({ type: true })
  .partial()
  .meta({ id: 'UpdateTransaction' });

export const refundBody = z
  .object({
    amount: amountSchema.optional().describe('Defaults to what is left to refund'),
    occurredAt: isoDate.optional(),
  })
  .meta({ id: 'Refund' });

const ids = z.array(z.uuid()).min(1).max(100);

export const bulkDeleteBody = z.object({ ids }).meta({ id: 'BulkDelete' });
export const bulkCategorizeBody = z
  .object({ ids, categoryId: z.uuid() })
  .meta({ id: 'BulkCategorize' });
export const bulkResult = z.object({ count: z.number().int() }).meta({ id: 'BulkResult' });

export const transferFeeQuery = z.object({
  accountId: z.uuid(),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
});

export const transferFeeResponse = z
  .object({
    fee: z.number().int(),
    rule: z.enum(['INSTAPAY']).nullable(),
    rateBasisPoints: z.number().int().nullable().describe('Fee rate, 10 means 0.1%'),
    minFee: z.number().int().nullable().describe('Piastres'),
    maxFee: z.number().int().nullable().describe('Piastres'),
    balanceAfter: z
      .number()
      .int()
      .describe('Piastres left in the source account once the amount and fee leave it'),
  })
  .meta({ id: 'TransferFee' });
