import { useLocation, useNavigate } from 'react-router';
import { getMe, session, unwrap, type AuthSession } from '@/lib/api/client';
import { useSetMe } from './session-hooks';

export function useCompleteSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const setMe = useSetMe();
  return async (auth: AuthSession) => {
    session.signIn(auth);
    setMe(await unwrap(getMe()));
    const from = (location.state as { from?: string } | null)?.from;
    await navigate(auth.user.onboarded ? (from ?? '/') : '/setup', { replace: true });
  };
}
