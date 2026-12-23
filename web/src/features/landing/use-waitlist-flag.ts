import { useEffect, useState } from 'react';

/**
 * The landing page is prerendered without the API client, so the launch status is read after mount.
 * A failed check leaves the normal landing page in place.
 */
export function useWaitlistFlag() {
  const [waitlist, setWaitlist] = useState(false);
  useEffect(() => {
    let current = true;
    import('@/features/waitlist/launch')
      .then(({ fetchLaunch }) => fetchLaunch())
      .then((launch) => {
        if (current) setWaitlist(launch.waitlist);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);
  return waitlist;
}
