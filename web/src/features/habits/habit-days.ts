import { addDays, fromDateKey, toDateKey } from '@/lib/date-key';
import { say } from '@/lib/i18n/ui-text';
import type { HabitDay, HabitProgress } from './habits-api';

const SATURDAY = 6;
/** Saturday first, the way an Egyptian week is read. */
export const WEEK_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;

export const weekdayOf = (key: string) => fromDateKey(key).getDay();

export const columnOf = (key: string) => (weekdayOf(key) - SATURDAY + 7) % 7;

export const dayNumber = (key: string) => fromDateKey(key).getDate();

export const shiftMonth = (month: string, by: number) => {
  const first = fromDateKey(`${month}-01`);
  first.setMonth(first.getMonth() + by);
  return toDateKey(first).slice(0, 7);
};

export function weeksOf(days: HabitDay[]) {
  const weeks: HabitDay[][] = [];
  days.forEach((day) => {
    const week = weeks.at(-1);
    if (!week || weekdayOf(day.date) === SATURDAY) weeks.push([day]);
    else week.push(day);
  });
  return weeks;
}

/** The newest day of the shown month that can be ticked, if it has one. */
export const lastOpenDay = (days: HabitDay[], today: string) =>
  days.findLast((day) => day.date <= today)?.date;

export type CellState = 'done' | 'missed' | 'open' | 'off' | 'future' | 'before';

export function cellState(habit: HabitProgress, date: string, today: string): CellState {
  if (date > today) return 'future';
  if (date < habit.startsOn) return 'before';
  if (habit.checkedDays.includes(date)) return 'done';
  if (!habit.weekdays.includes(weekdayOf(date))) return 'off';
  return date === today ? 'open' : 'missed';
}

export const canTick = (habit: HabitProgress, date: string, today: string) =>
  date >= habit.startsOn && date <= today;

export const stateLabel = (state: CellState) =>
  ({
    done: say('تمت', 'done'),
    missed: say('ما اتعملتش', 'missed'),
    open: say('لسه', 'not done yet'),
    off: say('مش مطلوبة', 'not scheduled'),
    future: say('لسه جاي', 'in the future'),
    before: say('قبل البداية', 'before the start day'),
  })[state];

/** Any date that falls on the weekday, for naming it. */
export const sampleDate = (weekday: number) => addDays('2023-01-01', weekday);
