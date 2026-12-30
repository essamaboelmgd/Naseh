import type { Habit } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { dateKey, startOfToday } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { withQuotaLock } from '../../lib/quota-lock.js';
import { lockRow } from '../../lib/row-lock.js';
import type { z } from 'zod';
import type { createHabitBody, updateHabitBody } from './habits.schemas.js';
import { rangeDays, streaks, totals } from './habit-stats.js';

type Create = z.output<typeof createHabitBody>;
type Update = z.output<typeof updateHabitBody>;
const dbDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
const dayKey = (day: Date) => day.toISOString().slice(0, 10);
const present = (habit: Habit) => ({
  id: habit.id,
  title: habit.title,
  icon: habit.icon,
  weekdays: habit.weekdays,
  startsOn: dayKey(habit.startsOn),
});
const todayKey = () => dateKey(startOfToday());

const MAX_HABITS = 50;
/** Streaks walk every day since the start, so the start cannot be arbitrarily old. */
const OLDEST_START_YEARS = 2;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const sorted = (weekdays: number[]) => [...weekdays].sort((a, b) => a - b);

function validStart(day: string, today: string) {
  const oldest = `${Number(today.slice(0, 4)) - OLDEST_START_YEARS}${today.slice(4)}`;
  if (day > today || day < oldest) {
    throw new AppError('VALIDATION_FAILED', 'Start date must be within the last two years', {
      field: 'startsOn',
    });
  }
}

export function createHabitsService(db: Database) {
  return {
    async month(userId: string, requested?: string) {
      const today = todayKey();
      const month = requested ?? today.slice(0, 7);
      if (month > today.slice(0, 7))
        throw new AppError('VALIDATION_FAILED', 'Month cannot be in the future');
      const [year, number] = month.split('-').map(Number);
      const previous = new Date(Date.UTC(year ?? 0, (number ?? 1) - 2, 1))
        .toISOString()
        .slice(0, 7);
      const rows = await db.habit.findMany({
        where: { userId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      });
      const ids = rows.map((row) => row.id);
      const checks = ids.length
        ? await db.habitCheck.findMany({
            where: { habitId: { in: ids }, day: { lte: dbDate(today) } },
          })
        : [];
      const byHabit = new Map<string, Set<string>>(ids.map((id) => [id, new Set()]));
      for (const check of checks) byHabit.get(check.habitId)?.add(dayKey(check.day));
      const habits = rows.map((row) => ({
        ...present(row),
        checkedDays: byHabit.get(row.id) ?? new Set<string>(),
      }));
      const days = rangeDays(month);
      const previousDays = rangeDays(previous);
      const daily = days.map((date) => ({ date, ...totals(habits, [date], today) }));
      const summary = totals(habits, days, today);
      return {
        month,
        today,
        summary: {
          ...summary,
          perfectDays: daily.filter((day) => day.due > 0 && day.done === day.due).length,
          previousPercent: totals(habits, previousDays, today).percent,
        },
        todaySummary: totals(habits, [today], today),
        days: daily,
        habits: habits.map((habit) => ({
          ...habit,
          ...streaks(habit, today),
          ...totals([habit], days, today),
          checkedDays: days.filter((day) => habit.checkedDays.has(day)),
        })),
      };
    },
    async create(userId: string, input: Create) {
      const today = todayKey();
      const startsOn = input.startsOn ?? today;
      validStart(startsOn, today);
      return withQuotaLock(db, userId, async (tx) => {
        const count = await tx.habit.count({ where: { userId } });
        if (count >= MAX_HABITS) throw new AppError('CONFLICT', 'Habit limit reached');
        const position = await tx.habit.aggregate({ where: { userId }, _max: { position: true } });
        return present(
          await tx.habit.create({
            data: {
              userId,
              title: input.title,
              icon: input.icon ?? 'STAR',
              weekdays: sorted(input.weekdays ?? EVERY_DAY),
              startsOn: dbDate(startsOn),
              position: (position._max.position ?? -1) + 1,
            },
          }),
        );
      });
    },
    async update(userId: string, id: string, input: Update) {
      if (input.startsOn) validStart(input.startsOn, todayKey());
      return withQuotaLock(db, userId, async (tx) => {
        await lockRow(tx, 'Habit', id);
        const row = await tx.habit.findFirst({ where: { id, userId } });
        if (!row) throw new AppError('NOT_FOUND', 'Habit not found');
        return present(
          await tx.habit.update({
            where: { id },
            data: {
              title: input.title,
              icon: input.icon,
              weekdays: input.weekdays && sorted(input.weekdays),
              startsOn: input.startsOn ? dbDate(input.startsOn) : undefined,
            },
          }),
        );
      });
    },
    async reorder(userId: string, ids: string[]) {
      await withQuotaLock(db, userId, async (tx) => {
        const rows = await tx.habit.findMany({ where: { userId }, select: { id: true } });
        const supplied = new Set(ids);
        if (
          supplied.size !== ids.length ||
          supplied.size !== rows.length ||
          rows.some((row) => !supplied.has(row.id))
        )
          throw new AppError('VALIDATION_FAILED', 'Provide every habit exactly once');
        for (const [position, id] of ids.entries())
          await tx.habit.update({ where: { id }, data: { position } });
      });
    },
    async setDay(userId: string, id: string, date: string, done: boolean) {
      const today = todayKey();
      return withQuotaLock(db, userId, async (tx) => {
        await lockRow(tx, 'Habit', id);
        const habit = await tx.habit.findFirst({ where: { id, userId } });
        if (!habit) throw new AppError('NOT_FOUND', 'Habit not found');
        if (date > today || date < dayKey(habit.startsOn))
          throw new AppError('VALIDATION_FAILED', 'Day is outside the habit period');
        const where = { habitId_day: { habitId: id, day: dbDate(date) } };
        if (done)
          await tx.habitCheck.upsert({
            where,
            create: { habitId: id, day: dbDate(date) },
            update: {},
          });
        else await tx.habitCheck.deleteMany({ where: { habitId: id, day: dbDate(date) } });
        return { date, done };
      });
    },
    async remove(userId: string, id: string) {
      await withQuotaLock(db, userId, async (tx) => {
        await lockRow(tx, 'Habit', id);
        const result = await tx.habit.deleteMany({ where: { id, userId } });
        if (!result.count) throw new AppError('NOT_FOUND', 'Habit not found');
      });
    },
  };
}

export type HabitsService = ReturnType<typeof createHabitsService>;
