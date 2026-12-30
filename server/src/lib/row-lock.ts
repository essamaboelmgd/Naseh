import { Prisma } from '../generated/prisma/client.js';

type LockableTable =
  | 'Transaction'
  | 'Debt'
  | 'Goal'
  | 'Account'
  | 'Holding'
  | 'User'
  | 'Task'
  | 'Habit'
  | 'Family'
  | 'RecurringPayment';

/** Holds a row until the surrounding database transaction ends, so a check and its write cannot interleave. */
export async function lockRow(tx: Prisma.TransactionClient, table: LockableTable, id: string) {
  const mode = table === 'User' ? Prisma.sql`FOR NO KEY UPDATE` : Prisma.sql`FOR UPDATE`;
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM ${Prisma.raw(`"${table}"`)} WHERE "id" = ${id}::uuid ${mode}`,
  );
}
