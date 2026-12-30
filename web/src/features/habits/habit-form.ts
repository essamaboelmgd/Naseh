import { say } from '@/lib/i18n/ui-text';
import type { Habit, HabitInput } from './habits-api';

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const TITLE_MIN = 2;
const OLDEST_START_YEARS = 2;

const oldestStart = (today: string) =>
  `${Number(today.slice(0, 4)) - OLDEST_START_YEARS}${today.slice(4)}`;

export const initialHabit = (habit: Habit | undefined, today: string): HabitInput => ({
  title: habit?.title ?? '',
  icon: habit?.icon ?? 'STAR',
  weekdays: habit?.weekdays ?? EVERY_DAY,
  startsOn: habit?.startsOn ?? today,
});

export function validateHabit(form: HabitInput, today: string) {
  return {
    title:
      form.title.trim().length < TITLE_MIN
        ? say('اكتب اسم من حرفين على الأقل.', 'Enter a name of at least 2 characters.')
        : undefined,
    weekdays:
      form.weekdays.length === 0
        ? say('اختار يوم واحد على الأقل.', 'Choose at least one day.')
        : undefined,
    startsOn:
      !form.startsOn || form.startsOn > today
        ? say('اختار يوم لحد النهارده.', 'Choose a day up to today.')
        : form.startsOn < oldestStart(today)
          ? say('أقدم بداية من سنتين.', 'The start can be two years back at most.')
          : undefined,
  };
}

export function changedHabit(form: HabitInput, habit: Habit): Partial<HabitInput> {
  return {
    ...(form.title !== habit.title && { title: form.title }),
    ...(form.icon !== habit.icon && { icon: form.icon }),
    ...(form.weekdays.join() !== habit.weekdays.join() && { weekdays: form.weekdays }),
    ...(form.startsOn !== habit.startsOn && { startsOn: form.startsOn }),
  };
}
