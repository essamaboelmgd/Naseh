import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { habitsApi, type HabitInput, type HabitMonth } from './habits-api';

const KEY = ['habits'] as const;
/** Ticks and moves share it, so the page reloads once the last of them is saved. */
const CHANGE_KEY = ['habits', 'change'] as const;

export const useHabitMonth = (month: string | undefined) =>
  useQuery({
    queryKey: [...KEY, 'month', month ?? 'current'],
    queryFn: () => habitsApi.month(month),
    placeholderData: keepPreviousData,
  });

export interface Toggle {
  id: string;
  date: string;
  done: boolean;
}

const dayOf = ({ id, date }: Toggle) => `${id} ${date}`;

function withDay(data: HabitMonth, { id, date, done }: Toggle): HabitMonth {
  return {
    ...data,
    habits: data.habits.map((habit) => {
      if (habit.id !== id) return habit;
      const others = habit.checkedDays.filter((day) => day !== date);
      return { ...habit, checkedDays: done ? [...others, date] : others };
    }),
  };
}

function reordered(data: HabitMonth, ids: string[]): HabitMonth {
  return {
    ...data,
    habits: ids.flatMap((id) => data.habits.filter((habit) => habit.id === id)),
  };
}

function useCache() {
  const queryClient = useQueryClient();
  return {
    queryClient,
    patch: (change: (data: HabitMonth) => HabitMonth) => {
      queryClient.setQueriesData<HabitMonth>({ queryKey: KEY }, (data) => data && change(data));
    },
    refresh: () => queryClient.invalidateQueries({ queryKey: KEY }),
    refreshAfterLast: () =>
      queryClient.isMutating({ mutationKey: CHANGE_KEY }) === 1
        ? queryClient.invalidateQueries({ queryKey: KEY })
        : undefined,
  };
}

/** Ticks show at once; percentages and streaks wait for the server. */
export function useToggleDay() {
  const { queryClient, patch, refreshAfterLast } = useCache();
  const [error, setError] = useState<unknown>(null);
  /** What the server holds for each day that still has a change on its way. */
  const saved = useRef(new Map<string, { done: boolean; waiting: number }>());
  const isDone = ({ id, date }: Toggle) =>
    queryClient
      .getQueriesData<HabitMonth>({ queryKey: KEY })
      .some(([, data]) =>
        data?.habits.some((habit) => habit.id === id && habit.checkedDays.includes(date)),
      );
  const mutation = useMutation({
    mutationKey: CHANGE_KEY,
    scope: { id: 'habit-toggle' },
    mutationFn: ({ id, date, done }: Toggle) => habitsApi.setDay(id, date, done),
    onMutate: async (change) => {
      setError(null);
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = saved.current.get(dayOf(change));
      saved.current.set(dayOf(change), {
        done: before?.done ?? isDone(change),
        waiting: (before?.waiting ?? 0) + 1,
      });
      patch((data) => withDay(data, change));
    },
    onSuccess: (_, change) => {
      const day = saved.current.get(dayOf(change));
      if (day) saved.current.set(dayOf(change), { ...day, done: change.done });
    },
    onError: (failure, change) => {
      setError(failure);
      const day = saved.current.get(dayOf(change));
      if (day?.waiting === 1) patch((data) => withDay(data, { ...change, done: day.done }));
    },
    onSettled: (_data, _error, change) => {
      const day = saved.current.get(dayOf(change));
      if (day && day.waiting > 1)
        saved.current.set(dayOf(change), { ...day, waiting: day.waiting - 1 });
      else saved.current.delete(dayOf(change));
      return refreshAfterLast();
    },
  });
  return { toggle: mutation.mutate, error };
}

export function useHabitOrder() {
  const { queryClient, patch, refreshAfterLast } = useCache();
  return useMutation({
    mutationKey: CHANGE_KEY,
    scope: { id: 'habit-order' },
    mutationFn: (ids: string[]) => habitsApi.order(ids),
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      patch((data) => reordered(data, ids));
    },
    onSettled: refreshAfterLast,
  });
}

export function useHabitActions() {
  const { refresh } = useCache();
  const create = useMutation({
    mutationFn: (body: HabitInput) => habitsApi.create(body),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<HabitInput> }) =>
      habitsApi.update(id, body),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => habitsApi.remove(id),
    onSuccess: refresh,
  });
  return { create, update, remove };
}
