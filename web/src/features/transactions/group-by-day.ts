import type { Transaction } from '@/lib/api/client';
import { cairoDateKey } from '@/lib/date-key';

export interface DayGroup {
  /** The Cairo calendar day, the key of the API's per-day totals. */
  key: string;
  items: Transaction[];
}

/** Keeps the API's newest-first order and starts a new group whenever the Cairo day changes. */
export function groupByDay(transactions: readonly Transaction[]): DayGroup[] {
  return transactions.reduce<DayGroup[]>((groups, transaction) => {
    const key = cairoDateKey(transaction.occurredAt);
    const last = groups.at(-1);
    if (last?.key === key) {
      return [...groups.slice(0, -1), { ...last, items: [...last.items, transaction] }];
    }
    return [...groups, { key, items: [transaction] }];
  }, []);
}
