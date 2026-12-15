import { Prisma } from '../generated/prisma/client.js';

type LockableTable = 'Transaction' | 'Debt' | 'Goal' | 'Account';

/** Holds a row until the surrounding database transaction ends, so a check and its write cannot interleave. */
export async function lockRow(tx: Prisma.TransactionClient, table: LockableTable, id: string) {
  await tx.$executeRaw(
    Prisma.sql`SELECT 1 FROM ${Prisma.raw(`"${table}"`)} WHERE "id" = ${id}::uuid FOR UPDATE`,
  );
}
