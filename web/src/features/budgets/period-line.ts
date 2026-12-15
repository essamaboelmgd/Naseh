import type { Dashboard } from '@/lib/api/client';
import { daysUntil, formatDayMonth, formatMonthName } from '@/lib/format';
import { daysLeftLabel } from './budget-status';

const DAY_MS = 86_400_000;

/** «ديسمبر · من 25 نوفمبر لـ 24 ديسمبر · فاضل 11 يوم», named after the month the period ends in. */
export function periodLine(period: Dashboard['period']) {
  const lastDay = new Date(new Date(period.end).getTime() - DAY_MS).toISOString();
  const month = formatMonthName(lastDay);
  const daysLeft = daysUntil(period.end);
  return {
    month,
    daysLeft,
    line: `${month} · من ${formatDayMonth(period.start)} لـ ${formatDayMonth(lastDay)} · ${daysLeftLabel(daysLeft)}`,
  };
}
