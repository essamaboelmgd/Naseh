import type { Prisma } from '../generated/prisma/client.js';
import type { Database } from './prisma.js';
import { lockRow } from './row-lock.js';

/** Serialize quota checks and writes for the same owner. */
export function withQuotaLock<T>(
  db: Database,
  userId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return db.$transaction(async (tx) => {
    await lockRow(tx, 'User', userId);
    return work(tx);
  });
}
