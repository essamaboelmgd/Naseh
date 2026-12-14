import { dateKey, daysBetween, localDate, startOfToday } from '../../lib/period.js';
import { advance, type Frequency } from './schedule.js';

const AMOUNT_TOLERANCE = 0.1;
const GAP_DAYS: Record<'MONTHLY' | 'WEEKLY', readonly [number, number]> = {
  MONTHLY: [25, 35],
  WEEKLY: [6, 8],
};

export interface Payment {
  title: string;
  amount: number;
  currency: string;
  accountId: string;
  categoryId: string | null;
  occurredAt: Date;
}

export const normalizeTitle = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value =
    sorted.length % 2
      ? (sorted[middle] as number)
      : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
  return Math.round(value);
}

function cadenceOf(payments: Payment[]): 'MONTHLY' | 'WEEKLY' | null {
  const gaps = payments
    .slice(1)
    .map((payment, index) =>
      daysBetween(startOfToday(payments[index]?.occurredAt), startOfToday(payment.occurredAt)),
    );
  for (const frequency of ['MONTHLY', 'WEEKLY'] as const) {
    const [min, max] = GAP_DAYS[frequency];
    if (gaps.every((gap) => gap >= min && gap <= max)) return frequency;
  }
  return null;
}

/**
 * Payments that look like a subscription: the same title and currency, similar amounts,
 * and a steady monthly or weekly rhythm. `tracked` holds names already being followed.
 */
export function detectRecurring(payments: Payment[], tracked: ReadonlySet<string>) {
  const groups = new Map<string, Payment[]>();
  for (const payment of payments) {
    const key = `${normalizeTitle(payment.title)}|${payment.currency}`;
    groups.set(key, [...(groups.get(key) ?? []), payment]);
  }

  const suggestions = [];
  for (const [key, group] of groups) {
    if (tracked.has(key.slice(0, key.lastIndexOf('|')))) continue;
    const center = median(group.map((payment) => payment.amount));
    const similar = group
      .filter((payment) => Math.abs(payment.amount - center) <= center * AMOUNT_TOLERANCE)
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    const frequency = similar.length >= 2 ? cadenceOf(similar) : null;
    const last = similar.at(-1);
    if (!frequency || !last) continue;

    const anchorDay = localDate(last.occurredAt).day;
    suggestions.push({
      name: last.title.trim(),
      amount: median(similar.map((payment) => payment.amount)),
      currency: last.currency,
      frequency: frequency satisfies Frequency,
      accountId: last.accountId,
      categoryId: last.categoryId,
      lastPaidAt: last.occurredAt.toISOString(),
      nextDueDate: dateKey(advance(startOfToday(last.occurredAt), frequency, anchorDay)),
      occurrences: similar.length,
    });
  }
  return suggestions.sort((a, b) => b.lastPaidAt.localeCompare(a.lastPaidAt));
}
