import type { RecurringCalendar } from '@/lib/api/client';

export const HOME_CURRENCY = 'EGP';

/** What is still unpaid this month: the calendar lists only payments not yet made. */
export function unpaidThisMonth(calendar: RecurringCalendar | undefined) {
  return (calendar?.items ?? [])
    .filter((entry) => entry.currency === HOME_CURRENCY)
    .reduce((sum, entry) => sum + entry.amount, 0);
}
