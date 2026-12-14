import type { Transaction } from '@/lib/api/client';

export interface DayGroup {
  key: string;
  date: string;
  items: Transaction[];
}

/** Keeps the API's newest-first order and starts a new group whenever the local day changes. */
export function groupByDay(transactions: readonly Transaction[]): DayGroup[] {
  return transactions.reduce<DayGroup[]>((groups, transaction) => {
    const key = new Date(transaction.occurredAt).toDateString();
    const last = groups.at(-1);
    if (last?.key === key) {
      return [...groups.slice(0, -1), { ...last, items: [...last.items, transaction] }];
    }
    return [...groups, { key, date: transaction.occurredAt, items: [transaction] }];
  }, []);
}
