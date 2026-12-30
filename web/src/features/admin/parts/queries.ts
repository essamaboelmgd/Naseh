import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminPlans, unwrap } from '@/lib/api/client';

export const adminPlansKey = ['admin', 'plans'];

export function useAdminPlans() {
  return useQuery({ queryKey: adminPlansKey, queryFn: () => unwrap(getAdminPlans()) });
}

/** An admin change: every admin figure may depend on it, so they are all read again. */
export function useAdminMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
  onDone?: () => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['admin'] });
      onDone?.();
    },
  });
}
