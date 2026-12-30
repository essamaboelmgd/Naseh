import { useQuery } from '@tanstack/react-query';
import { getPublicLaunch, unwrap } from '@/lib/api/client';

/** Stocks wait for a price source; until the server says otherwise they read as coming soon. */
export function useStocksOpen(): boolean {
  const launch = useQuery({
    queryKey: ['launch'],
    queryFn: () => unwrap(getPublicLaunch()),
    staleTime: Infinity,
  });
  return launch.data?.stocks ?? false;
}
