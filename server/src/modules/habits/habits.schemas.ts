import { z } from 'zod';

const date = z.iso.date();
const icon = z.enum([
  'MOSQUE',
  'BOOK',
  'WATER',
  'GYM',
  'WALK',
  'SLEEP',
  'STUDY',
  'MONEY',
  'HEART',
  'STAR',
]);
const weekdays = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .refine((days) => new Set(days).size === days.length, 'Weekdays must be unique');
const fields = { title: z.string().trim().min(2).max(60), icon, weekdays, startsOn: date };

export const createHabitBody = z
  .object(fields)
  .partial({ icon: true, weekdays: true, startsOn: true });
export const updateHabitBody = z
  .object(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field');
export const habitSchema = z
  .object({ id: z.uuid(), title: z.string(), icon, weekdays: z.array(z.number()), startsOn: date })
  .meta({ id: 'Habit' });
const stats = z.object({
  due: z.number().int(),
  done: z.number().int(),
  percent: z.number().int().nullable(),
});
export const habitMonthSchema = z
  .object({
    month: z.string(),
    today: date,
    summary: stats.extend({
      perfectDays: z.number().int(),
      previousPercent: z.number().int().nullable(),
    }),
    todaySummary: stats,
    days: z.array(stats.extend({ date })),
    habits: z.array(
      habitSchema.extend({
        streak: z.number().int(),
        bestStreak: z.number().int(),
        ...stats.shape,
        checkedDays: z.array(date),
      }),
    ),
  })
  .meta({ id: 'HabitMonth' });
export const monthQuery = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export const habitDayParams = z.object({ id: z.uuid(), date });
export const habitDayBody = z.object({ done: z.boolean() });
export const habitDayResponse = z.object({ date, done: z.boolean() });
export const habitOrderBody = z.object({ ids: z.array(z.uuid()) });
