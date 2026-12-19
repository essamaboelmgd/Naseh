import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';

export const NET_WORTH_RANGES = ['1m', '3m', '6m', '1y', 'all'] as const;
export const netWorthRange = z.enum(NET_WORTH_RANGES);

export const assetClass = z.enum([
  'GOLD',
  'CASH_BANK',
  'CERTIFICATE',
  'FUND',
  'STOCK',
  'CRYPTO',
  'REAL_ESTATE',
  'OTHER',
  'RECEIVABLE',
]);

export const liabilityKind = z.enum(['CREDIT_CARD', 'OVERDRAFT', 'DEBT', 'INSTALLMENT']);

const money = z.number().int();

export const netWorthChange = z
  .object({
    amount: money.describe('Piastres; negative when net worth fell'),
    bp: z.number().int().nullable().describe('Basis points of the earlier net worth'),
    since: z.iso.date().describe('The day the comparison starts from'),
  })
  .meta({ id: 'NetWorthChange' });

export const allocationSchema = z
  .object({
    class: assetClass,
    total: money,
    shareBp: z.number().int().describe('Basis points; all shares add up to exactly 10000'),
    count: z.number().int().describe('Accounts, holdings or debts behind the total'),
    grams: z
      .string()
      .nullable()
      .describe('GOLD only: total grams, gold pounds counted as 8 g; not adjusted for karat'),
  })
  .meta({ id: 'NetWorthAllocation' });

export const liabilityItemSchema = z
  .object({
    kind: liabilityKind,
    sourceId: z.uuid().describe('The card account, debt or installment plan it comes from'),
    name: z.string(),
    amount: money.describe('What is still owed'),
    last4: z.string().nullable(),
    personName: z.string().nullable(),
    paidCount: z.number().int().nullable(),
    totalCount: z.number().int().nullable(),
    remainingCount: z.number().int().nullable(),
    dueDate: z.iso.date().nullable(),
  })
  .meta({ id: 'NetWorthLiability' });

export const seriesPointSchema = z.object({
  date: z.iso.date(),
  netWorth: money,
  assets: money,
  liabilities: money,
});

export const netWorthQuery = z.object({ range: netWorthRange.default('3m') });

export const netWorthResponse = z
  .object({
    currency: z.string(),
    asOf: isoDate,
    netWorth: money,
    assetsTotal: money,
    liabilitiesTotal: money,
    range: netWorthRange,
    change: netWorthChange.nullable().describe('Over the requested range; null on the first day'),
    monthChange: netWorthChange.nullable().describe('Against about one month ago'),
    allocation: z.array(allocationSchema).describe('Largest first; empty without assets'),
    liabilities: z.object({ total: money, items: z.array(liabilityItemSchema) }),
    series: z.array(seriesPointSchema).describe('One point per day with a snapshot, oldest first'),
    pricesStale: z.boolean().describe('Some holding is valued with a stale or missing price'),
    otherCurrencies: z
      .array(z.object({ currency: z.string(), total: money }))
      .describe(
        'Assets in other currencies, including EGP holdings and receivables; excluded from totals',
      ),
    otherCurrencyLiabilities: z
      .array(z.object({ currency: z.string(), total: money, items: z.array(liabilityItemSchema) }))
      .describe('Liabilities in other currencies, shown separately without conversion'),
  })
  .meta({ id: 'NetWorth' });
