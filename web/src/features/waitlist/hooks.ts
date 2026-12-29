import { useMutation, useQuery } from '@tanstack/react-query';
import { postWaitlist, unwrap, type JoinWaitlist } from '@/lib/api/client';
import { fetchLaunch } from './launch';

const ONE_MINUTE = 60_000;

/**
 * `waitlist` is true and `open` is true only on the server's word; a failed check claims neither.
 */
export function useWaitlistMode() {
  const launch = useQuery({
    queryKey: ['launch'],
    queryFn: fetchLaunch,
    staleTime: ONE_MINUTE,
    retry: 1,
  });
  return {
    pending: launch.isPending,
    waitlist: launch.data?.waitlist === true,
    open: launch.data?.waitlist === false,
    founderOffer: launch.data?.founderOffer === true,
  };
}

export const useJoinWaitlist = () =>
  useMutation({ mutationFn: (body: JoinWaitlist) => unwrap(postWaitlist({ body })) });
