import { formatMonth } from '@/lib/format';

const MONTHS_OFFERED = 12;

export const ALL_TIME = 'all';

const keyOf = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

export const currentMonthKey = (now = new Date()) => keyOf(now);

export function monthOptions(now = new Date()) {
  const months = Array.from({ length: MONTHS_OFFERED }, (_, back) => {
    const date = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return { value: keyOf(date), label: formatMonth(date) };
  });
  return [...months, { value: ALL_TIME, label: 'كل الوقت' }];
}

/** The API's `from` (inclusive) and `to` (exclusive) for one calendar month. */
export function monthRange(key: string) {
  if (key === ALL_TIME) return {};
  const [year = 0, month = 1] = key.split('-').map(Number);
  return {
    from: new Date(year, month - 1, 1).toISOString(),
    to: new Date(year, month, 1).toISOString(),
  };
}
