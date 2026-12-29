import { useLocation, useNavigate } from 'react-router';
import { getMe, session, unwrap, type AuthSession } from '@/lib/api/client';
import { guestLocale } from '@/lib/i18n/guest-locale';
import { savePreferences } from '@/features/settings/settings-api';
import { useSetMe } from './session-hooks';

export function useCompleteSignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const setMe = useSetMe();
  return async (auth: AuthSession) => {
    session.signIn(auth);
    const me = await unwrap(getMe());
    const chosen = guestLocale();
    // A new account starts in the language its owner signed up in.
    const startsInChosen = !me.user.onboarded && me.user.locale !== chosen;
    // Signing in must not fail because the language could not be saved.
    setMe(startsInChosen ? await savePreferences({ locale: chosen }).catch(() => me) : me);
    const from = (location.state as { from?: string } | null)?.from;
    await navigate(auth.user.onboarded ? (from ?? '/') : '/setup', { replace: true });
  };
}
