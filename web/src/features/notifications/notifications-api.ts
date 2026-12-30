import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getNotifications,
  deleteNotifications,
  deleteNotificationsById,
  patchNotificationsByIdRead,
  postNotificationsReadAll,
  getDailyReview,
  postDailyReviewComplete,
  unwrap,
} from '@/lib/api/client';

const key = ['notifications'] as const;
export const useNotifications = () =>
  useQuery({
    queryKey: key,
    queryFn: () => unwrap(getNotifications()),
    refetchInterval: 60_000,
  });

export function useNotificationActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: key });
  return {
    read: useMutation({
      mutationFn: (id: string) => unwrap(patchNotificationsByIdRead({ path: { id } })),
      onSuccess: refresh,
    }),
    all: useMutation({ mutationFn: () => unwrap(postNotificationsReadAll()), onSuccess: refresh }),
    deleteOne: useMutation({
      mutationFn: (id: string) => unwrap(deleteNotificationsById({ path: { id } })),
      onSuccess: refresh,
    }),
    deleteRead: useMutation({
      mutationFn: () => unwrap(deleteNotifications()),
      onSuccess: refresh,
    }),
  };
}

export type DailyReview = Awaited<ReturnType<typeof fetchDailyReview>>;

const fetchDailyReview = () => unwrap(getDailyReview());

export const useDailyReview = () =>
  useQuery({
    queryKey: ['daily-review'],
    queryFn: fetchDailyReview,
  });

export function useCompleteReview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(postDailyReviewComplete()),
    onSuccess: (review) => {
      client.setQueryData(['daily-review'], review);
    },
  });
}
