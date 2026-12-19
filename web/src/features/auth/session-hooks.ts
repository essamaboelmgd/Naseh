import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { disablePush } from '@/features/push/browser-push';
import { clearAllDrafts } from '@/features/offline/draft-store';
import {
  getMe,
  postAuthLogout,
  postAuthLogoutAll,
  session,
  unwrap,
  type Me,
} from '@/lib/api/client';

export const meQueryKey = ['me'] as const;

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.getSnapshot);
}

export function useMe() {
  const { status } = useSession();
  return useQuery({
    queryKey: meQueryKey,
    queryFn: () => unwrap(getMe()),
    enabled: status === 'signed-in',
    staleTime: 60_000,
  });
}

export function useSetMe() {
  const queryClient = useQueryClient();
  return (me: Me) => {
    queryClient.setQueryData(meQueryKey, me);
  };
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return async (everywhere = false) => {
    try {
      await disablePush().catch(() => undefined);
      await (everywhere ? postAuthLogoutAll() : postAuthLogout({ body: {} }));
    } finally {
      await clearAllDrafts().catch(() => undefined);
      session.clear();
      queryClient.clear();
    }
  };
}
