import { localizedDates } from '@/lib/i18n/dates';
import { translate, type Locale } from '@/lib/i18n/translations';

const MONTHS_OFFERED = 12;

export const ALL_TIME = 'all';

const keyOf = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

export const currentMonthKey = (now = new Date()) => keyOf(now);

export function monthOptions(now = new Date(), locale: Locale = 'ar') {
  const dates = localizedDates(locale);
  const months = Array.from({ length: MONTHS_OFFERED }, (_, back) => {
    const date = new Date(now.getFullYear(), now.getMonth() - back, 1);
    return { value: keyOf(date), label: dates.month(date) };
  });
  return [...months, { value: ALL_TIME, label: translate(locale, 'كل الوقت') }];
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
