import type { QueryClient } from '@tanstack/react-query';
import { session } from '@/lib/api/client';

/** However a session ends, the next person on this browser must not see its data. */
export function clearOnSignOut(queryClient: QueryClient): () => void {
  let signedIn = session.getSnapshot().status === 'signed-in';
  const unsubscribe = session.subscribe(() => {
    const now = session.getSnapshot().status === 'signed-in';
    if (signedIn && !now) queryClient.clear();
    signedIn = now;
  });
  return () => {
    unsubscribe();
  };
}
