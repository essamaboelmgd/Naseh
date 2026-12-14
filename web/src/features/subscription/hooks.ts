import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getPlans,
  postSubscriptionCancel,
  postSubscriptionResume,
  postSubscriptionTrial,
  unwrap,
  type Me,
  type Subscription,
} from '@/lib/api/client';
import { meQueryKey } from '@/features/auth/session-hooks';

export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: () => unwrap(getPlans()),
    staleTime: 5 * 60_000,
  });
}

export function useSubscriptionAction(action: 'trial' | 'cancel' | 'resume') {
  const queryClient = useQueryClient();
  const calls = {
    trial: () => unwrap(postSubscriptionTrial()),
    cancel: () => unwrap(postSubscriptionCancel()),
    resume: () => unwrap(postSubscriptionResume()),
  };
  return useMutation({
    mutationFn: calls[action],
    onSuccess: (subscription: Subscription) => {
      queryClient.setQueryData<Me>(meQueryKey, (me) => (me ? { ...me, subscription } : me));
    },
  });
}
