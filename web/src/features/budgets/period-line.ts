import type { Dashboard } from '@/lib/api/client';
import { daysUntil, formatDayMonth, formatMonthName } from '@/lib/format';
import { localizedDates } from '@/lib/i18n/dates';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';
import { daysLeftLabel } from './budget-status';

const DAY_MS = 86_400_000;

/** «ديسمبر · من 25 نوفمبر لـ 24 ديسمبر · فاضل 11 يوم», named after the month the period ends in. */
export function periodLine(period: Dashboard['period'], locale: Locale = 'ar') {
  const lastDay = new Date(new Date(period.end).getTime() - DAY_MS).toISOString();
  const month =
    locale === 'en' ? localizedDates(locale).monthName(lastDay) : formatMonthName(lastDay);
  const daysLeft = daysUntil(period.end);
  return {
    month,
    daysLeft,
    line:
      locale === 'en'
        ? `${month} · ${localizedDates(locale).dayMonth(period.start)} to ${localizedDates(locale).dayMonth(lastDay)} · ${daysLeftLabel(daysLeft, locale)}`
        : say(
            `${month} · من ${formatDayMonth(period.start)} لـ ${formatDayMonth(lastDay)} · ${daysLeftLabel(daysLeft)}`,
            `${month} · ${formatDayMonth(period.start)} to ${formatDayMonth(lastDay)} · ${daysLeftLabel(daysLeft, 'en')}`,
          ),
  };
}
