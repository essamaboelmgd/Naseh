import { z } from 'zod';

const rangeFields = z.object({ from: z.iso.date(), to: z.iso.date() });

export const reportRangeQuery = rangeFields
  .refine((value) => value.from <= value.to, {
    path: ['to'],
    error: 'to must be on or after from',
  })
  .refine(
    (value) =>
      (Date.parse(`${value.to}T00:00:00.000Z`) - Date.parse(`${value.from}T00:00:00.000Z`)) /
        86_400_000 <
      366,
    { path: ['to'], error: 'The report range cannot exceed 366 days' },
  )
  .meta({ id: 'ReportRangeQuery' });

export const financeQuery = reportRangeQuery.meta({ id: 'FinanceQuery' });
export const analyticsQuery = reportRangeQuery.meta({ id: 'AnalyticsQuery' });

const moneySeriesRow = z.object({
  date: z.string(),
  revenue: z.number().int(),
  refunds: z.number().int(),
  expenses: z.number().int(),
  adSpend: z.number().int(),
  distributed: z.number().int(),
  net: z.number().int(),
});

export const financeResponse = z
  .object({
    range: rangeFields,
    revenue: z.number().int(),
    refunds: z.number().int(),
    expenses: z.number().int(),
    adSpend: z.number().int(),
    distributed: z.number().int(),
    net: z.number().int(),
    available: z.number().int().describe('All-time net after all distributions'),
    revenueByPlan: z.array(z.object({ planCode: z.string(), amount: z.number().int() })),
    revenueByMethod: z.array(z.object({ method: z.string().nullable(), amount: z.number().int() })),
    series: z.array(moneySeriesRow),
    seriesUnit: z.enum(['day', 'month']),
  })
  .meta({ id: 'FinanceReport' });

export const marketingQuery = reportRangeQuery
  .extend({ groupBy: z.enum(['source', 'campaign']).default('source') })
  .meta({ id: 'MarketingQuery' });

const marketingMetrics = z.object({
  visits: z.number().int().nonnegative(),
  joins: z.number().int().nonnegative(),
  accounts: z.number().int().nonnegative(),
  payers: z.number().int().nonnegative(),
  newPayers: z.number().int().nonnegative(),
  revenue: z.number().int(),
  spend: z.number().int(),
  conversion: z
    .number()
    .nullable()
    .describe('Accounts divided by visits; null when visits are zero'),
  cac: z
    .number()
    .nullable()
    .describe('Spend divided by new payers; null when there are no new payers'),
  roas: z.number().nullable().describe('Revenue divided by spend; null when spend is zero'),
  ctr: z
    .number()
    .nullable()
    .describe('Clicks divided by impressions; null when there are no impressions'),
  cpc: z.number().nullable().describe('Spend divided by clicks; null when there are no clicks'),
  cpm: z
    .number()
    .nullable()
    .describe('Spend per 1,000 impressions; null when there are no impressions'),
  impressions: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
});

export const marketingRow = marketingMetrics
  .extend({ source: z.string().nullable(), campaign: z.string().nullable() })
  .meta({ id: 'MarketingRow' });

export const marketingResponse = z
  .object({
    range: rangeFields,
    groupBy: z.enum(['source', 'campaign']),
    rows: z.array(marketingRow),
    totals: marketingMetrics,
  })
  .meta({ id: 'MarketingReport' });

const kpi = z.object({ value: z.number().nullable(), previous: z.number().nullable() });

export const analyticsResponse = z
  .object({
    range: rangeFields,
    previous: rangeFields,
    kpis: z.object({
      newAccounts: kpi,
      recordedAccounts: kpi,
      paidAccounts: kpi,
      activationRate: kpi,
    }),
    funnel: z.object({
      created: z.number().int(),
      finishedSetup: z.number().int(),
      addedAccount: z.number().int(),
      recorded: z.number().int(),
      recordedOn3Days: z.number().int(),
      paid: z.number().int(),
    }),
    daily: z.array(
      z.object({
        date: z.iso.date(),
        signups: z.number().int(),
        recorders: z.number().int(),
        transactions: z.number().int(),
      }),
    ),
    governorates: z.array(
      z.object({ governorate: z.string().nullable(), users: z.number().int() }),
    ),
    sources: z.array(z.object({ source: z.string().nullable(), users: z.number().int() })),
    clients: z.array(z.object({ client: z.string().nullable(), users: z.number().int() })),
    orders: z.object({
      PENDING: z.number().int(),
      APPROVED: z.number().int(),
      REJECTED: z.number().int(),
      CANCELED: z.number().int(),
      REFUNDED: z.number().int(),
    }),
  })
  .meta({ id: 'AnalyticsReport' });

export type ReportRangeInput = z.infer<typeof reportRangeQuery>;
export type MarketingInput = z.infer<typeof marketingQuery>;
