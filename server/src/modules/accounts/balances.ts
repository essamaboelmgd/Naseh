import { Prisma } from '../../generated/prisma/client.js';
import type { Database } from '../../lib/prisma.js';

type Queryable = Pick<Database, '$queryRaw'>;

/**
 * How a transaction moves money. Keep the SQL below and `effectOn` in step:
 * EXPENSE   -amount            on the account
 * INCOME    +amount            on the account
 * REFUND    +amount            on the account
 * ADJUSTMENT +amount (signed)  on the account
 * DEBT_OUT  -amount            on the account (lent out, or a borrowed debt paid back)
 * DEBT_IN   +amount            on the account (borrowed, or a lent debt paid back)
 * TRANSFER  -(amount + fee)    on the account, +(toAmount ?? amount) on toAccount
 */
export interface MovingTransaction {
  type: string;
  accountId: string;
  toAccountId: string | null;
  amount: bigint;
  toAmount: bigint | null;
  fee: bigint;
}

export function effectOn(tx: MovingTransaction, accountId: string): bigint {
  let effect = 0n;
  if (tx.accountId === accountId) {
    if (tx.type === 'EXPENSE' || tx.type === 'DEBT_OUT') effect -= tx.amount;
    else if (tx.type === 'TRANSFER') effect -= tx.amount + tx.fee;
    else effect += tx.amount;
  }
  if (tx.type === 'TRANSFER' && tx.toAccountId === accountId) {
    effect += tx.toAmount ?? tx.amount;
  }
  return effect;
}

/** Net movement per account for one user, optionally only from `since`. */
export async function movements(
  db: Queryable,
  userId: string,
  since?: Date,
): Promise<Map<string, bigint>> {
  const window = since ? Prisma.sql`AND "occurredAt" >= ${since}` : Prisma.empty;
  const tradeWindow = since ? Prisma.sql`AND t."occurredAt" >= ${since}` : Prisma.empty;
  const rows = await db.$queryRaw<{ accountId: string; delta: bigint }[]>`
    SELECT "accountId", SUM(delta)::bigint AS delta FROM (
      SELECT "accountId",
        CASE "type"
          WHEN 'EXPENSE' THEN -"amount"
          WHEN 'DEBT_OUT' THEN -"amount"
          WHEN 'TRANSFER' THEN -("amount" + "fee")
          ELSE "amount"
        END AS delta
      FROM "Transaction" WHERE "userId" = ${userId}::uuid ${window}
      UNION ALL
      SELECT "toAccountId" AS "accountId", COALESCE("toAmount", "amount") AS delta
      FROM "Transaction"
      WHERE "userId" = ${userId}::uuid AND "type" = 'TRANSFER' ${window}
      UNION ALL
      SELECT t."accountId", CASE t."type" WHEN 'BUY' THEN -t."amount" ELSE t."amount" END
      FROM "HoldingTrade" t JOIN "Holding" h ON h.id = t."holdingId"
      WHERE h."userId" = ${userId}::uuid AND t."accountId" IS NOT NULL ${tradeWindow}
      UNION ALL
      SELECT t."accountId", t."amount"
      FROM "HoldingYield" t JOIN "Holding" h ON h.id = t."holdingId"
      WHERE h."userId" = ${userId}::uuid AND t."accountId" IS NOT NULL ${tradeWindow}
      UNION ALL
      SELECT t."accountId", t."amount"
      FROM "CertificateRedemption" t JOIN "Holding" h ON h.id = t."holdingId"
      WHERE h."userId" = ${userId}::uuid AND t."accountId" IS NOT NULL ${tradeWindow}
    ) AS moves
    GROUP BY "accountId"`;
  return new Map(rows.map((row) => [row.accountId, row.delta]));
}
