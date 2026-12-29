import {
  formatDate,
  formatDay,
  formatDayMonth,
  formatDayShortMonth,
  formatMonth,
  formatMonthName,
  formatMonthYear,
  formatShortDate,
  formatRelativeDay,
  formatShortDayName,
  formatTime,
  formatWeekday,
} from '@/lib/format';
import {
  formatKey,
  formatKeyLong,
  formatMonth as formatKeyMonth,
  fromDateKey,
} from '@/lib/date-key';
import type { Locale } from './translations';

const englishDate = (date: string | Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', options).format(
    typeof date === 'string' ? new Date(date) : date,
  );

export function localizedDates(locale: Locale) {
  if (locale === 'ar') {
    return {
      date: formatDate,
      day: formatDay,
      dayMonth: formatDayMonth,
      dayShortMonth: formatDayShortMonth,
      relativeDay: formatRelativeDay,
      shortDayName: formatShortDayName,
      weekday: formatWeekday,
      weekdayShort: (iso: string) =>
        new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(new Date(iso)),
      key: formatKey,
      keyLong: formatKeyLong,
      keyMonth: formatKeyMonth,
      month: formatMonth,
      monthName: formatMonthName,
      monthYear: formatMonthYear,
      shortDate: formatShortDate,
      time: formatTime,
    };
  }
  const day = (iso: string, now = new Date()) => {
    const date = new Date(iso);
    const difference = Math.round(
      (new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) /
        86_400_000,
    );
    if (difference === 0) return 'Today';
    if (difference === 1) return 'Yesterday';
    return englishDate(date, { weekday: 'long', day: 'numeric', month: 'long' });
  };
  const weekday = (iso: string) =>
    englishDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const dayMonth = (iso: string) => englishDate(iso, { day: 'numeric', month: 'long' });
  return {
    date: (date: string) => englishDate(date, { day: 'numeric', month: 'long', year: 'numeric' }),
    day,
    dayMonth,
    dayShortMonth: (iso: string) => englishDate(iso, { day: 'numeric', month: 'short' }),
    relativeDay: (iso: string, now = new Date()) => {
      const label = day(iso, now);
      return label === 'Today' || label === 'Yesterday' ? label : dayMonth(iso);
    },
    shortDayName: (iso: string, now = new Date()) => {
      const label = day(iso, now);
      return label === 'Today' || label === 'Yesterday'
        ? `${label} · ${weekday(iso)}`
        : weekday(iso);
    },
    weekday,
    weekdayShort: (iso: string) => englishDate(iso, { weekday: 'short' }),
    key: (key: string) => englishDate(fromDateKey(key), { day: 'numeric', month: 'short' }),
    keyLong: (key: string) =>
      englishDate(fromDateKey(key), { day: 'numeric', month: 'long', year: 'numeric' }),
    keyMonth: (year: number, month: number) =>
      englishDate(new Date(year, month, 1), { month: 'long', year: 'numeric' }),
    month: (date: Date) => englishDate(date, { month: 'long', year: 'numeric' }),
    monthName: (date: string) => englishDate(date, { month: 'long' }),
    monthYear: (date: string) => englishDate(date, { month: 'long', year: 'numeric' }),
    shortDate: (date: string) => englishDate(date, { day: 'numeric', month: 'short' }),
    time: (date: string) => englishDate(date, { hour: 'numeric', minute: '2-digit' }),
  };
}
