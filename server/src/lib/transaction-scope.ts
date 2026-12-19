import { AsyncLocalStorage } from 'node:async_hooks';
import type { Prisma } from '../generated/prisma/client.js';
import type { Database } from './prisma.js';

/** Reuses the enclosing transaction across services without changing their public APIs. */
export function transactionScope(database: Database) {
  const storage = new AsyncLocalStorage<Prisma.TransactionClient>();
  const db = new Proxy(database, {
    get(target, property) {
      const current = storage.getStore();
      if (!current) {
        const value: unknown = Reflect.get(target, property, target);
        return typeof value === 'function'
          ? (value as (...args: unknown[]) => unknown).bind(target)
          : value;
      }
      if (property === '$transaction') {
        return (work: ((tx: Prisma.TransactionClient) => Promise<unknown>) | Promise<unknown>[]) =>
          typeof work === 'function' ? work(current) : Promise.all(work);
      }
      const value: unknown = Reflect.get(current, property, current);
      return typeof value === 'function'
        ? (value as (...args: unknown[]) => unknown).bind(current)
        : value;
    },
  });
  async function run<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const current = storage.getStore();
    if (current) return work(current);
    return database.$transaction((tx) => storage.run(tx, () => work(tx)), {
      maxWait: 10_000,
      timeout: 30_000,
    });
  }
  return { db, run };
}
