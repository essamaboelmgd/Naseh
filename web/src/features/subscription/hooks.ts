import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getBillingMethods,
  getPlans,
  postSubscriptionTrial,
  unwrap,
  type Me,
  type Subscription,
} from '@/lib/api/client';
import { meQueryKey } from '@/features/auth/session-hooks';
type BillingMethods = NonNullable<Awaited<ReturnType<typeof getBillingMethods>>['data']>;
export type BillingMethod = BillingMethods['methods'][number];

export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: () => unwrap(getPlans()),
    staleTime: 5 * 60_000,
  });
}
export function useRefreshBilling() {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: meQueryKey }),
      client.invalidateQueries({ queryKey: ['billing'] }),
    ]);
  };
}
export function useStartTrial() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(postSubscriptionTrial()),
    onSuccess: (subscription: Subscription) => {
      client.setQueryData<Me>(meQueryKey, (me) => (me ? { ...me, subscription } : me));
    },
  });
}
