import { unwrap } from '@/lib/api/client';
import { client } from '@/lib/api/generated/client.gen';

export const HABIT_ICONS = [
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
] as const;

export type HabitIconKey = (typeof HABIT_ICONS)[number];

export interface Habit {
  id: string;
  title: string;
  icon: HabitIconKey;
  /** 0 is Sunday. */
  weekdays: number[];
  startsOn: string;
}

export interface HabitProgress extends Habit {
  streak: number;
  bestStreak: number;
  due: number;
  done: number;
  percent: number | null;
  checkedDays: string[];
}

export interface HabitDay {
  date: string;
  due: number;
  done: number;
  percent: number | null;
}

export interface HabitMonth {
  month: string;
  today: string;
  summary: {
    due: number;
    done: number;
    percent: number | null;
    perfectDays: number;
    previousPercent: number | null;
  };
  todaySummary: { due: number; done: number; percent: number | null };
  days: HabitDay[];
  habits: HabitProgress[];
}

export type HabitInput = Omit<Habit, 'id'>;

const security = [{ scheme: 'bearer' as const, type: 'http' as const }];
const headers = { 'Content-Type': 'application/json' };

export const habitsApi = {
  month: (month?: string) =>
    unwrap(
      client.get<{ 200: HabitMonth }>({
        url: '/v1/habits',
        query: month ? { month } : {},
        security,
      }),
    ),
  create: (body: HabitInput) =>
    unwrap(client.post<{ 201: Habit }>({ url: '/v1/habits', body, headers, security })),
  update: (id: string, body: Partial<HabitInput>) =>
    unwrap(
      client.patch<{ 200: Habit }>({
        url: '/v1/habits/{id}',
        path: { id },
        body,
        headers,
        security,
      }),
    ),
  setDay: (id: string, date: string, done: boolean) =>
    unwrap(
      client.put<{ 200: { date: string; done: boolean } }>({
        url: '/v1/habits/{id}/days/{date}',
        path: { id, date },
        body: { done },
        headers,
        security,
      }),
    ),
  order: async (ids: string[]) => {
    await unwrap(client.put({ url: '/v1/habits/order', body: { ids }, headers, security }));
  },
  remove: async (id: string) => {
    await unwrap(client.delete({ url: '/v1/habits/{id}', path: { id }, security }));
  },
};
