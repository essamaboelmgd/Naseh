import { LOCALE } from './format';

/** Calendar days travel as "YYYY-MM-DD" strings; these helpers never go through UTC. */

const pad = (value: number) => String(value).padStart(2, '0');

export const toDateKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayKey = (now = new Date()) => toDateKey(now);

const cairoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The Cairo calendar day of an instant: the day the API groups its per-day totals by. */
export const cairoDateKey = (iso: string) => cairoDay.format(new Date(iso));

export function fromDateKey(key: string) {
  const [year = 0, month = 1, day = 1] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export const isDateKey = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toDateKey(fromDateKey(value)) === value;
};

export function addDays(key: string, days: number) {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export const monthStart = (year: number, month: number) => toDateKey(new Date(year, month, 1));
export const monthEnd = (year: number, month: number) => toDateKey(new Date(year, month + 1, 0));

const shortDay = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const longDay = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const monthTitle = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

export const formatKey = (key: string) => shortDay.format(fromDateKey(key));
export const formatKeyLong = (key: string) => longDay.format(fromDateKey(key));
export const formatMonth = (year: number, month: number) =>
  monthTitle.format(new Date(year, month, 1));
