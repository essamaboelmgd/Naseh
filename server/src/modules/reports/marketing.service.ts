import type { Database } from '../../lib/prisma.js';
import { dateOnlyValue, jsonInteger, reportRange } from './range.js';
import type { MarketingInput } from './reports.schemas.js';

interface Deps {
  db: Database;
}

interface RawRow {
  source: string | null;
  campaign: string | null;
  visits: string;
  joins: string;
  accounts: string;
  payers: string;
  new_payers: string;
  revenue: string;
  spend: string;
  impressions: string;
  clicks: string;
}

interface Totals {
  visits: bigint;
  joins: bigint;
  accounts: bigint;
  payers: bigint;
  newPayers: bigint;
  revenue: bigint;
  spend: bigint;
  impressions: bigint;
  clicks: bigint;
}

const emptyTotals = (): Totals => ({
  visits: 0n,
  joins: 0n,
  accounts: 0n,
  payers: 0n,
  newPayers: 0n,
  revenue: 0n,
  spend: 0n,
  impressions: 0n,
  clicks: 0n,
});

function rawTotals(row: RawRow): Totals {
  return {
    visits: BigInt(row.visits),
    joins: BigInt(row.joins),
    accounts: BigInt(row.accounts),
    payers: BigInt(row.payers),
    newPayers: BigInt(row.new_payers),
    revenue: BigInt(row.revenue),
    spend: BigInt(row.spend),
    impressions: BigInt(row.impressions),
    clicks: BigInt(row.clicks),
  };
}

function add(target: Totals, source: Totals) {
  target.visits += source.visits;
  target.joins += source.joins;
  target.accounts += source.accounts;
  target.payers += source.payers;
  target.newPayers += source.newPayers;
  target.revenue += source.revenue;
  target.spend += source.spend;
  target.impressions += source.impressions;
  target.clicks += source.clicks;
}

function presentTotals(totals: Totals) {
  const visits = jsonInteger(totals.visits);
  const joins = jsonInteger(totals.joins);
  const accounts = jsonInteger(totals.accounts);
  const payers = jsonInteger(totals.payers);
  const newPayers = jsonInteger(totals.newPayers);
  const revenue = jsonInteger(totals.revenue);
  const spend = jsonInteger(totals.spend);
  const impressions = jsonInteger(totals.impressions);
  const clicks = jsonInteger(totals.clicks);
  return {
    visits,
    joins,
    accounts,
    payers,
    newPayers,
    revenue,
    spend,
    conversion: visits === 0 ? null : accounts / visits,
    cac: newPayers === 0 ? null : spend / newPayers,
    roas: spend === 0 ? null : revenue / spend,
    ctr: impressions === 0 ? null : clicks / impressions,
    cpc: clicks === 0 ? null : spend / clicks,
    cpm: impressions === 0 ? null : (spend / impressions) * 1000,
    impressions,
    clicks,
  };
}

function nonzero(totals: Totals) {
  return Object.values(totals).some((value) => value !== 0n);
}

export function createMarketingService({ db }: Deps) {
  async function report(input: MarketingInput) {
    const range = reportRange(input);
    const fromDay = dateOnlyValue(range.from);
    const toDay = dateOnlyValue(range.to);
    const rows = await db.$queryRaw<RawRow[]>`
      WITH paid_orders AS (
        SELECT o."userId", o."amount", o."reviewedAt", u."utmSource", u."utmCampaign",
          ROW_NUMBER() OVER (PARTITION BY o."userId" ORDER BY o."reviewedAt", o."createdAt", o."id") AS rank
        FROM "SubscriptionOrder" o
        JOIN "User" u ON u."id" = o."userId"
        WHERE o."status" = 'APPROVED' AND o."amount" > 0 AND o."refundedAt" IS NULL
          AND o."reviewedAt" IS NOT NULL AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
      ),
      metrics AS (
        SELECT NULLIF(v."source", '') AS source, NULLIF(v."campaign", '') AS campaign,
          SUM(v."count")::text AS visits, '0' AS joins, '0' AS accounts, '0' AS payers,
          '0' AS new_payers, '0' AS revenue, '0' AS spend, '0' AS impressions, '0' AS clicks
        FROM "VisitCount" v
        WHERE v."day" >= ${fromDay}::date AND v."day" <= ${toDay}::date
        GROUP BY 1, 2
        UNION ALL
        SELECT w."utmSource", w."utmCampaign", '0', COUNT(*)::text, '0', '0', '0', '0', '0', '0', '0'
        FROM "WaitlistEntry" w
        WHERE w."createdAt" >= ${range.start} AND w."createdAt" < ${range.endExclusive}
        GROUP BY w."utmSource", w."utmCampaign"
        UNION ALL
        SELECT u."utmSource", u."utmCampaign", '0', '0', COUNT(*)::text, '0', '0', '0', '0', '0', '0'
        FROM "User" u
        WHERE u."createdAt" >= ${range.start} AND u."createdAt" < ${range.endExclusive}
          AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
        GROUP BY u."utmSource", u."utmCampaign"
        UNION ALL
        SELECT p."utmSource", p."utmCampaign", '0', '0', '0', COUNT(DISTINCT p."userId")::text,
          COUNT(DISTINCT p."userId") FILTER (WHERE p.rank = 1)::text, '0', '0', '0', '0'
        FROM paid_orders p
        WHERE p."reviewedAt" >= ${range.start} AND p."reviewedAt" < ${range.endExclusive}
        GROUP BY p."utmSource", p."utmCampaign"
        UNION ALL
        SELECT p."utmSource", p."utmCampaign", '0', '0', '0', '0', '0',
          SUM(p."amount")::text, '0', '0', '0'
        FROM paid_orders p
        WHERE p."reviewedAt" >= ${range.start} AND p."reviewedAt" < ${range.endExclusive}
        GROUP BY p."utmSource", p."utmCampaign"
        UNION ALL
        SELECT l."utmSource", l."utmCampaign", '0', '0', '0', '0', '0', '0',
          SUM(l."amount")::text, COALESCE(SUM(l."impressions"), 0)::text,
          COALESCE(SUM(l."clicks"), 0)::text
        FROM "LedgerEntry" l
        WHERE l."kind" = 'AD_SPEND' AND l."day" >= ${fromDay}::date AND l."day" <= ${toDay}::date
        GROUP BY l."utmSource", l."utmCampaign"
      )
      SELECT source, campaign,
        COALESCE(SUM(visits::numeric), 0)::text AS visits,
        COALESCE(SUM(joins::numeric), 0)::text AS joins,
        COALESCE(SUM(accounts::numeric), 0)::text AS accounts,
        COALESCE(SUM(payers::numeric), 0)::text AS payers,
        COALESCE(SUM(new_payers::numeric), 0)::text AS new_payers,
        COALESCE(SUM(revenue::numeric), 0)::text AS revenue,
        COALESCE(SUM(spend::numeric), 0)::text AS spend,
        COALESCE(SUM(impressions::numeric), 0)::text AS impressions,
        COALESCE(SUM(clicks::numeric), 0)::text AS clicks
      FROM metrics
      GROUP BY source, campaign
      ORDER BY source NULLS FIRST, campaign NULLS FIRST
    `;

    const grouped = new Map<
      string,
      { source: string | null; campaign: string | null; totals: Totals }
    >();
    const all = emptyTotals();
    for (const row of rows) {
      const values = rawTotals(row);
      add(all, values);
      const source = row.source || null;
      const campaign = input.groupBy === 'campaign' ? row.campaign || null : null;
      const key = JSON.stringify([source, campaign]);
      const current = grouped.get(key);
      if (current) add(current.totals, values);
      else grouped.set(key, { source, campaign, totals: values });
    }

    return {
      range: { from: range.from, to: range.to },
      groupBy: input.groupBy,
      rows: [...grouped.values()]
        .filter(({ totals }) => nonzero(totals))
        .map(({ source, campaign, totals }) => ({ source, campaign, ...presentTotals(totals) }))
        .sort(
          (left, right) =>
            right.visits - left.visits ||
            right.accounts - left.accounts ||
            right.revenue - left.revenue,
        ),
      totals: presentTotals(all),
    };
  }

  return { report };
}

export type MarketingService = ReturnType<typeof createMarketingService>;
