import { useMutation, useQuery } from '@tanstack/react-query';
import { postWaitlist, unwrap, type JoinWaitlist } from '@/lib/api/client';
import { fetchLaunch } from './launch';

const ONE_MINUTE = 60_000;

/** True only when the server says the app is in waitlist mode; a failed check never blocks the app. */
export function useWaitlistMode() {
  const launch = useQuery({
    queryKey: ['launch'],
    queryFn: fetchLaunch,
    staleTime: ONE_MINUTE,
    retry: 1,
  });
  return { pending: launch.isPending, waitlist: launch.data?.waitlist === true };
}

export const useJoinWaitlist = () =>
  useMutation({ mutationFn: (body: JoinWaitlist) => unwrap(postWaitlist({ body })) });
