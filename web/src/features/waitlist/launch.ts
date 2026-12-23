import { getPublicLaunch, unwrap } from '@/lib/api/client';

export const fetchLaunch = () => unwrap(getPublicLaunch());
