/**
 * Calendar math in Cairo time. A user's month starts on their salary day
 * ("بداية الشهر يوم المرتب"); a salary day of 31 falls on the last day of shorter months.
 */
export const TIME_ZONE = 'Africa/Cairo';

export interface LocalDate {
  year: number;
  month: number;
  day: number;
}

export interface Period {
  start: Date;
  end: Date;
}

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function zonedParts(date: Date) {
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, Number(part.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return parts;
}

function offsetMs(date: Date): number {
  const p = zonedParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

export function localDate(date: Date): LocalDate {
  const { year, month, day } = zonedParts(date);
  return { year, month, day };
}

/** Midnight in Cairo. Month and day may overflow (day 0, month 13) like Date.UTC. */
export function startOfLocalDay(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  const first = guess - offsetMs(new Date(guess));
  return new Date(guess - offsetMs(new Date(first)));
}

export function dateKey(date: Date): string {
  const { year, month, day } = localDate(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addLocalDays(date: Date, days: number): Date {
  const { year, month, day } = localDate(date);
  return startOfLocalDay(year, month, day + days);
}

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

function anchor(year: number, month: number, salaryDay: number): Date {
  const normalized = new Date(Date.UTC(year, month - 1, 1));
  const y = normalized.getUTCFullYear();
  const m = normalized.getUTCMonth() + 1;
  return startOfLocalDay(y, m, Math.min(salaryDay, daysInMonth(y, m)));
}

export function periodContaining(now: Date, salaryDay = 1): Period {
  const { year, month } = localDate(now);
  let start = anchor(year, month, salaryDay);
  if (start > now) start = anchor(year, month - 1, salaryDay);
  const begun = localDate(start);
  return { start, end: anchor(begun.year, begun.month + 1, salaryDay) };
}

export function previousPeriod(period: Period, salaryDay = 1): Period {
  return periodContaining(new Date(period.start.getTime() - 1), salaryDay);
}
