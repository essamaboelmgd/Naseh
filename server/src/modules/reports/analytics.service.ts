import type { Database } from '../../lib/prisma.js';
import { dateOnlyValue, jsonIntegerText, precedingRange, reportRange } from './range.js';
import type { ReportRangeInput } from './reports.schemas.js';

interface Deps {
  db: Database;
}

interface CohortRow {
  period: string;
  created: string;
  finished_setup: string;
  added_account: string;
  recorded: string;
  recorded_on_3_days: string;
  paid: string;
}

interface DailyRow {
  date: Date;
  signups: string;
  recorders: string;
  transactions: string;
}

interface DimensionRow {
  dimension: 'governorate' | 'source' | 'client';
  value: string | null;
  users: string;
}

interface OrderCountRow {
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELED' | 'REFUNDED';
  count: string;
}

function count(value: string) {
  return jsonIntegerText(value);
}

function sumByDimension(rows: DimensionRow[], dimension: DimensionRow['dimension']) {
  return rows
    .filter((row) => row.dimension === dimension)
    .map((row) => ({
      value: row.value,
      users: count(row.users),
    }))
    .sort(
      (left, right) =>
        right.users - left.users || (left.value ?? '').localeCompare(right.value ?? ''),
    );
}

export function createAnalyticsService({ db }: Deps) {
  async function report(input: ReportRangeInput) {
    const range = reportRange(input);
    const previous = precedingRange(range);
    const fromDay = dateOnlyValue(range.from);
    const toDay = dateOnlyValue(range.to);

    const [cohorts, dailyRows, dimensions, orderRows] = await Promise.all([
      db.$queryRaw<CohortRow[]>`
        WITH transaction_days AS (
          SELECT t."userId", COUNT(DISTINCT (
            (t."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo'
          )::date) AS days
          FROM "Transaction" t
          GROUP BY t."userId"
        ),
        cohort AS (
          SELECT u.*,
            CASE WHEN u."createdAt" >= ${range.start} THEN 'current' ELSE 'previous' END AS period,
            COALESCE(td.days, 0) AS transaction_days
          FROM "User" u
          LEFT JOIN transaction_days td ON td."userId" = u."id"
          WHERE u."createdAt" >= ${previous.start} AND u."createdAt" < ${range.endExclusive}
            AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
        )
        SELECT c.period,
          COUNT(*)::text AS created,
          COUNT(*) FILTER (WHERE c."onboardedAt" IS NOT NULL)::text AS finished_setup,
          COUNT(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM "Account" a WHERE a."userId" = c."id"
          ))::text AS added_account,
          COUNT(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM "Transaction" t WHERE t."userId" = c."id"
          ))::text AS recorded,
          COUNT(*) FILTER (WHERE c.transaction_days >= 3)::text AS recorded_on_3_days,
          COUNT(*) FILTER (WHERE EXISTS (
            SELECT 1 FROM "SubscriptionOrder" o
            WHERE o."userId" = c."id" AND o."status" = 'APPROVED'
              AND o."amount" > 0 AND o."refundedAt" IS NULL
          ))::text AS paid
        FROM cohort c
        GROUP BY c.period
      `,
      db.$queryRaw<DailyRow[]>`
        WITH days AS (
          SELECT generate_series(${fromDay}::date, ${toDay}::date, interval '1 day')::date AS day
        ),
        signups AS (
          SELECT ((u."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date AS day,
            COUNT(*) AS signups
          FROM "User" u
          WHERE u."createdAt" >= ${range.start} AND u."createdAt" < ${range.endExclusive}
            AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
          GROUP BY 1
        ),
        activity AS (
          SELECT ((t."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Cairo')::date AS day,
            COUNT(*) AS transactions,
            COUNT(DISTINCT t."userId") AS recorders
          FROM "Transaction" t
          JOIN "User" u ON u."id" = t."userId"
          WHERE t."createdAt" >= ${range.start} AND t."createdAt" < ${range.endExclusive}
            AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
          GROUP BY 1
        )
        SELECT days.day AS date,
          COALESCE(signups.signups, 0)::text AS signups,
          COALESCE(activity.recorders, 0)::text AS recorders,
          COALESCE(activity.transactions, 0)::text AS transactions
        FROM days
        LEFT JOIN signups ON signups.day = days.day
        LEFT JOIN activity ON activity.day = days.day
        ORDER BY days.day
      `,
      db.$queryRaw<DimensionRow[]>`
        WITH cohort AS (
          SELECT u."governorate", u."utmSource", u."signupClient"
          FROM "User" u
          WHERE u."createdAt" >= ${range.start} AND u."createdAt" < ${range.endExclusive}
            AND u."role" <> 'ADMIN' AND u."demoExpiresAt" IS NULL
        )
        SELECT 'governorate'::text AS dimension, c."governorate" AS value, COUNT(*)::text AS users
        FROM cohort c GROUP BY c."governorate"
        UNION ALL
        SELECT 'source'::text, c."utmSource", COUNT(*)::text
        FROM cohort c GROUP BY c."utmSource"
        UNION ALL
        SELECT 'client'::text, c."signupClient", COUNT(*)::text
        FROM cohort c GROUP BY c."signupClient"
      `,
      db.$queryRaw<OrderCountRow[]>`
        SELECT o."status", COUNT(*)::text AS count
        FROM "SubscriptionOrder" o
        WHERE o."createdAt" >= ${range.start} AND o."createdAt" < ${range.endExclusive}
        GROUP BY o."status"
      `,
    ]);

    const emptyCohort: CohortRow = {
      period: '',
      created: '0',
      finished_setup: '0',
      added_account: '0',
      recorded: '0',
      recorded_on_3_days: '0',
      paid: '0',
    };
    const current = cohorts.find((row) => row.period === 'current') ?? emptyCohort;
    const prior = cohorts.find((row) => row.period === 'previous') ?? emptyCohort;
    const currentCreated = count(current.created);
    const currentRecorded = count(current.recorded);
    const priorCreated = count(prior.created);
    const priorRecorded = count(prior.recorded);

    const orderCounts = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      CANCELED: 0,
      REFUNDED: 0,
    };
    for (const row of orderRows) orderCounts[row.status] = count(row.count);

    return {
      range: { from: range.from, to: range.to },
      previous: { from: previous.from, to: previous.to },
      kpis: {
        newAccounts: { value: currentCreated, previous: priorCreated },
        recordedAccounts: { value: currentRecorded, previous: priorRecorded },
        paidAccounts: { value: count(current.paid), previous: count(prior.paid) },
        activationRate: {
          value: currentCreated === 0 ? null : currentRecorded / currentCreated,
          previous: priorCreated === 0 ? null : priorRecorded / priorCreated,
        },
      },
      funnel: {
        created: currentCreated,
        finishedSetup: count(current.finished_setup),
        addedAccount: count(current.added_account),
        recorded: currentRecorded,
        recordedOn3Days: count(current.recorded_on_3_days),
        paid: count(current.paid),
      },
      daily: dailyRows.map((row) => ({
        date: row.date.toISOString().slice(0, 10),
        signups: count(row.signups),
        recorders: count(row.recorders),
        transactions: count(row.transactions),
      })),
      governorates: sumByDimension(dimensions, 'governorate').map(({ value, users }) => ({
        governorate: value,
        users,
      })),
      sources: sumByDimension(dimensions, 'source').map(({ value, users }) => ({
        source: value,
        users,
      })),
      clients: sumByDimension(dimensions, 'client').map(({ value, users }) => ({
        client: value,
        users,
      })),
      orders: orderCounts,
    };
  }

  return { report };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
