import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema, signedAmountSchema } from '../../lib/money.js';
import { INSTITUTION_CODES, INSTITUTIONS } from './institutions.js';

export const accountKind = z.enum(['CASH', 'BANK', 'WALLET', 'CREDIT_CARD', 'SAVINGS']);
const institutionCode = z.enum(INSTITUTION_CODES);
const tone = z.string();

export const accountSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    kind: accountKind,
    institution: institutionCode.nullable(),
    last4: z.string().nullable(),
    currency: z.string(),
    balance: z.number().int().describe('Piastres'),
    openingBalance: z.number().int(),
    creditLimit: z.number().int().nullable(),
    statementDay: z.number().int().nullable(),
    dueDay: z.number().int().nullable(),
    minPaymentPercent: z.number().int().nullable(),
    excludeFromTotal: z
      .boolean()
      .describe('True when left out of totals: set by the owner, or because the account is linked'),
    linkedAccountId: z
      .uuid()
      .nullable()
      .describe('The account this one sits inside, such as InstaPay on a bank account'),
    archived: z.boolean(),
    sortOrder: z.number().int().optional(),
    createdAt: isoDate,
  })
  .meta({ id: 'Account' });

export const accountsSummarySchema = z
  .object({
    currency: z.string(),
    total: z.number().int().describe('Accounts in the main currency, excluded ones left out'),
    changeThisPeriod: z.number().int().describe('Net movement since the salary-day month began'),
    byKind: z.array(z.object({ kind: accountKind, total: z.number().int() })),
    otherCurrencies: z.array(z.object({ currency: z.string(), total: z.number().int() })),
  })
  .meta({ id: 'AccountsSummary' });

export const accountListResponse = z
  .object({ accounts: z.array(accountSchema), summary: accountsSummarySchema })
  .meta({ id: 'AccountList' });

export const accountDetailResponse = z
  .object({
    account: accountSchema,
    history: z
      .array(z.object({ date: z.string(), balance: z.number().int() }))
      .describe('Balance at the end of each of the last 30 days, Cairo time'),
  })
  .meta({ id: 'AccountDetail' });

export const cardSummarySchema = z
  .object({
    owed: z.number().int().describe('What the card is owed, never negative'),
    creditLimit: z.number().int().nullable(),
    available: z.number().int().nullable().describe('Limit minus owed; null without a limit'),
    utilizationPercent: z.number().int().nullable(),
    statementDate: z.iso.date().nullable().describe('Next statement date'),
    dueDate: z.iso.date().nullable().describe('Payment due date after that statement'),
    daysUntilDue: z.number().int().nullable(),
    minimumPayment: z.number().int(),
  })
  .meta({ id: 'CardSummary' });

export const institutionsResponse = z
  .object({
    institutions: z.array(
      z.object({
        code: institutionCode,
        name: z.string(),
        kind: z.enum(['BANK', 'WALLET']),
        tone,
        currency: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: 'InstitutionList' });

export const institutionsPayload = {
  institutions: INSTITUTIONS.map((entry) => ({
    code: entry.code,
    name: entry.name,
    kind: entry.kind,
    tone: entry.tone,
    currency: 'currency' in entry ? entry.currency : null,
  })),
};

const accountFields = {
  name: z.string().trim().min(1).max(40),
  kind: accountKind,
  institution: institutionCode.nullable(),
  last4: z
    .string()
    .regex(/^\d{4}$/, 'Last 4 digits only')
    .nullable(),
  openingBalance: signedAmountSchema,
  creditLimit: amountSchema.nullable(),
  excludeFromTotal: z.boolean(),
  linkedAccountId: z
    .uuid()
    .nullable()
    .describe('Same money as another account of yours; this one is then left out of totals'),
  statementDay: z.number().int().min(1).max(28).nullable(),
  dueDay: z.number().int().min(1).max(28).nullable(),
  minPaymentPercent: z.number().int().min(1).max(100).nullable(),
};

export const createAccountBody = z
  .object({
    name: accountFields.name,
    kind: accountFields.kind,
    institution: accountFields.institution.optional(),
    last4: accountFields.last4.optional(),
    currency: currencySchema.optional().describe("Defaults to the user's currency"),
    openingBalance: accountFields.openingBalance.default(0),
    creditLimit: accountFields.creditLimit.optional(),
    excludeFromTotal: accountFields.excludeFromTotal.default(false),
    linkedAccountId: accountFields.linkedAccountId.optional(),
    statementDay: accountFields.statementDay.optional().describe('Credit cards only'),
    dueDay: accountFields.dueDay.optional().describe('Credit cards only'),
    minPaymentPercent: accountFields.minPaymentPercent
      .optional()
      .describe('Credit cards only, defaults to 5'),
  })
  .meta({ id: 'CreateAccount' });

export const updateAccountBody = z
  .object({
    name: accountFields.name.optional(),
    kind: accountFields.kind.optional(),
    institution: accountFields.institution.optional(),
    last4: accountFields.last4.optional(),
    openingBalance: accountFields.openingBalance.optional(),
    creditLimit: accountFields.creditLimit.optional(),
    excludeFromTotal: accountFields.excludeFromTotal.optional(),
    linkedAccountId: accountFields.linkedAccountId.optional(),
    statementDay: accountFields.statementDay.optional(),
    dueDay: accountFields.dueDay.optional(),
    minPaymentPercent: accountFields.minPaymentPercent.optional(),
    archived: z.boolean().optional(),
  })
  .meta({ id: 'UpdateAccount' });

export const adjustBalanceBody = z
  .object({ balance: signedAmountSchema.describe('The real balance now, in piastres') })
  .meta({ id: 'AdjustBalance' });

export const listAccountsQuery = z.object({
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export const accountOrderBody = z.strictObject({ accountIds: z.array(z.uuid()).max(1000) });

export const paymentMethodSchema = z.object({
  id: z.uuid(),
  accountId: z.uuid(),
  name: z.string(),
  institution: institutionCode.nullable(),
});
export const paymentMethodsResponse = z.object({ paymentMethods: z.array(paymentMethodSchema) });
export const paymentMethodBody = z.strictObject({
  accountId: z.uuid(),
  name: accountFields.name,
  institution: institutionCode.nullable().optional(),
});
