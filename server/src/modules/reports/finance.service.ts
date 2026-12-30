import type { Database } from '../../lib/prisma.js';
import { addLocalDays, dateKey } from '../../lib/period.js';
import {
  dateColumnValue,
  dateOnlyValue,
  jsonInteger,
  jsonIntegerText,
  reportRange,
} from './range.js';
import type { ReportRangeInput } from './reports.schemas.js';

interface Deps {
  db: Database;
}

interface TotalsRow {
  revenue: string;
  refunds: string;
  expenses: string;
  ad_spend: string;
  distributed: string;
  lifetime_revenue: string;
  lifetime_refunds: string;
  lifetime_expenses: string;
  lifetime_ad_spend: string;
  lifetime_distributed: string;
}

interface GroupedMoneyRow {
  key: string | null;
  amount: string;
}

interface SeriesRow {
  period: Date;
  revenue: string;
  refunds: string;
  expenses: string;
  ad_spend: string;
  distributed: string;
}

function keysForSeries(from: string, to: string, days: number, unit: 'day' | 'month') {
  if (unit === 'day')
    return Array.from({ length: days }, (_, index) =>
      dateKey(addLocalDays(dateOnlyValue(from), index)),
    );

  const [year = 0, month = 1] = from.split('-').map(Number);
  const [lastYear = 0, lastMonth = 1] = to.split('-').map(Number);
  const keys: string[] = [];
  let cursor = new Date(Date.UTC(year, month - 1, 1));
  while (
    cursor.getUTCFullYear() < lastYear ||
    (cursor.getUTCFullYear() === lastYear && cursor.getUTCMonth() + 1 <= lastMonth)
  ) {
    keys.push(cursor.toISOString().slice(0, 10));
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }
  return keys;
}

const zeroSeries = (date: string) => ({
  date,
  revenue: 0,
  refunds: 0,
  expenses: 0,
  adSpend: 0,
  distributed: 0,
  net: 0,
});

export function createFinanceService({ db }: Deps) {
  async function report(input: ReportRangeInput) {
    const range = reportRange(input);
    const fromDay = dateOnlyValue(range.from);
    const toDay = dateOnlyValue(range.to);
    const unit: 'day' | 'month' = range.days <= 62 ? 'day' : 'month';

    const [totalsRows, plans, methods, seriesRows] = await Promise.all([
      db.$queryRaw<TotalsRow[]>`
        SELECT
          COALESCE((SELECT SUM(o."amount") FROM "SubscriptionOrder" o
            WHERE o."reviewedAt" >= ${range.start} AND o."reviewedAt" < ${range.endExclusive}
              AND o."status" IN ('APPROVED', 'REFUNDED')), 0)::text AS revenue,
          COALESCE((SELECT SUM(o."amount") FROM "SubscriptionOrder" o
            WHERE o."refundedAt" >= ${range.start} AND o."refundedAt" < ${range.endExclusive}), 0)::text AS refunds,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l
            WHERE l."day" >= ${fromDay}::date AND l."day" <= ${toDay}::date AND l."kind" = 'EXPENSE'), 0)::text AS expenses,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l
            WHERE l."day" >= ${fromDay}::date AND l."day" <= ${toDay}::date AND l."kind" = 'AD_SPEND'), 0)::text AS ad_spend,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l
            WHERE l."day" >= ${fromDay}::date AND l."day" <= ${toDay}::date AND l."kind" = 'DISTRIBUTION'), 0)::text AS distributed,
          COALESCE((SELECT SUM(o."amount") FROM "SubscriptionOrder" o
            WHERE o."reviewedAt" IS NOT NULL AND o."status" IN ('APPROVED', 'REFUNDED')), 0)::text AS lifetime_revenue,
          COALESCE((SELECT SUM(o."amount") FROM "SubscriptionOrder" o WHERE o."refundedAt" IS NOT NULL), 0)::text AS lifetime_refunds,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l WHERE l."kind" = 'EXPENSE'), 0)::text AS lifetime_expenses,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l WHERE l."kind" = 'AD_SPEND'), 0)::text AS lifetime_ad_spend,
          COALESCE((SELECT SUM(l."amount") FROM "LedgerEntry" l WHERE l."kind" = 'DISTRIBUTION'), 0)::text AS lifetime_distributed
      `,
      db.$queryRaw<GroupedMoneyRow[]>`
        SELECT o."planCode" AS key, COALESCE(SUM(o."amount"), 0)::text AS amount
        FROM "SubscriptionOrder" o
        WHERE o."reviewedAt" >= ${range.start} AND o."reviewedAt" < ${range.endExclusive}
          AND o."status" IN ('APPROVED', 'REFUNDED')
        GROUP BY o."planCode"
        ORDER BY o."planCode"
      `,
      db.$queryRaw<GroupedMoneyRow[]>`
        SELECT o."method" AS key, COALESCE(SUM(o."amount"), 0)::text AS amount
        FROM "SubscriptionOrder" o
        WHERE o."reviewedAt" >= ${range.start} AND o."reviewedAt" < ${range.endExclusive}
          AND o."status" IN ('APPROVED', 'REFUNDED')
        GROUP BY o."method"
        ORDER BY o."method" NULLS FIRST
      `,
      db.$queryRaw<SeriesRow[]>`
        WITH flows AS (
          SELECT
            CASE WHEN ${unit} = 'day'
              THEN date_trunc('day', (o."reviewedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date
              ELSE date_trunc('month', (o."reviewedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date END AS period,
            SUM(o."amount") AS revenue,
            0::numeric AS refunds,
            0::numeric AS expenses,
            0::numeric AS ad_spend,
            0::numeric AS distributed
          FROM "SubscriptionOrder" o
          WHERE o."reviewedAt" >= ${range.start} AND o."reviewedAt" < ${range.endExclusive}
            AND o."status" IN ('APPROVED', 'REFUNDED')
          GROUP BY 1
          UNION ALL
          SELECT
            CASE WHEN ${unit} = 'day'
              THEN date_trunc('day', (o."refundedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date
              ELSE date_trunc('month', (o."refundedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date END,
            0::numeric,
            SUM(o."amount"),
            0::numeric,
            0::numeric,
            0::numeric
          FROM "SubscriptionOrder" o
          WHERE o."refundedAt" >= ${range.start} AND o."refundedAt" < ${range.endExclusive}
          GROUP BY 1
          UNION ALL
          SELECT
            CASE WHEN ${unit} = 'day'
              THEN l."day"::date ELSE date_trunc('month', l."day"::timestamp)::date END,
            0::numeric, 0::numeric,
            SUM(l."amount") FILTER (WHERE l."kind" = 'EXPENSE'),
            SUM(l."amount") FILTER (WHERE l."kind" = 'AD_SPEND'),
            SUM(l."amount") FILTER (WHERE l."kind" = 'DISTRIBUTION')
          FROM "LedgerEntry" l
          WHERE l."day" >= ${fromDay}::date AND l."day" <= ${toDay}::date
          GROUP BY 1
        )
        SELECT period,
          COALESCE(SUM(revenue), 0)::text AS revenue,
          COALESCE(SUM(refunds), 0)::text AS refunds,
          COALESCE(SUM(expenses), 0)::text AS expenses,
          COALESCE(SUM(ad_spend), 0)::text AS ad_spend,
          COALESCE(SUM(distributed), 0)::text AS distributed
        FROM flows
        GROUP BY period
        ORDER BY period
      `,
    ]);

    const totals = totalsRows[0];
    if (!totals) throw new Error('Finance totals query returned no row');
    const revenueTotal = BigInt(totals.revenue);
    const refundsTotal = BigInt(totals.refunds);
    const expensesTotal = BigInt(totals.expenses);
    const adSpendTotal = BigInt(totals.ad_spend);
    const distributedTotal = BigInt(totals.distributed);
    const revenue = jsonInteger(revenueTotal);
    const refunds = jsonInteger(refundsTotal);
    const expenses = jsonInteger(expensesTotal);
    const adSpend = jsonInteger(adSpendTotal);
    const distributed = jsonInteger(distributedTotal);
    const net = jsonInteger(revenueTotal - refundsTotal - expensesTotal - adSpendTotal);
    const available = jsonInteger(
      BigInt(totals.lifetime_revenue) -
        BigInt(totals.lifetime_refunds) -
        BigInt(totals.lifetime_expenses) -
        BigInt(totals.lifetime_ad_spend) -
        BigInt(totals.lifetime_distributed),
    );

    const series = new Map(
      keysForSeries(range.from, range.to, range.days, unit).map((key) => [key, zeroSeries(key)]),
    );
    for (const row of seriesRows) {
      const date = dateColumnValue(row.period);
      const revenueTotal = BigInt(row.revenue);
      const refundsTotal = BigInt(row.refunds);
      const expenseTotal = BigInt(row.expenses);
      const adSpendTotal = BigInt(row.ad_spend);
      const distributedTotal = BigInt(row.distributed);
      const revenueValue = jsonInteger(revenueTotal);
      const refundsValue = jsonInteger(refundsTotal);
      const expenseValue = jsonInteger(expenseTotal);
      const adSpendValue = jsonInteger(adSpendTotal);
      const distributedValue = jsonInteger(distributedTotal);
      series.set(date, {
        date,
        revenue: revenueValue,
        refunds: refundsValue,
        expenses: expenseValue,
        adSpend: adSpendValue,
        distributed: distributedValue,
        net: jsonInteger(revenueTotal - refundsTotal - expenseTotal - adSpendTotal),
      });
    }

    return {
      range: { from: range.from, to: range.to },
      revenue,
      refunds,
      expenses,
      adSpend,
      distributed,
      net,
      available,
      revenueByPlan: plans.map(({ key, amount }) => ({
        planCode: key ?? '',
        amount: jsonIntegerText(amount),
      })),
      revenueByMethod: methods.map(({ key, amount }) => ({
        method: key,
        amount: jsonIntegerText(amount),
      })),
      series: [...series.values()],
      seriesUnit: unit,
    };
  }

  return { report };
}

export type FinanceService = ReturnType<typeof createFinanceService>;
