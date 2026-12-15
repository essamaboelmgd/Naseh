import type { RecurringCalendar } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

export const HOME_CURRENCY = 'EGP';

/** What is still unpaid this month: the calendar lists only payments not yet made. */
export function unpaidThisMonth(calendar: RecurringCalendar | undefined) {
  return homeEntries(calendar).reduce((sum, entry) => sum + entry.amount, 0);
}

/** How many payments are still to make this month; undefined until the calendar has loaded. */
export function unpaidCountThisMonth(calendar: RecurringCalendar | undefined) {
  return calendar ? homeEntries(calendar).length : undefined;
}

const homeEntries = (calendar: RecurringCalendar | undefined) =>
  (calendar?.items ?? []).filter((entry) => entry.currency === HOME_CURRENCY);

/** "4 من 7" once the calendar says how many are left, otherwise just how many were paid. */
export function paidNote(paidCount: number, unpaidCount: number | undefined) {
  if (unpaidCount === undefined) return `${formatCount(paidCount)} دفعات`;
  return `${formatCount(paidCount)} من ${formatCount(paidCount + unpaidCount)}`;
}
