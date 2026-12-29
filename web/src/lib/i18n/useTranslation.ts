import { QueryClientContext, notifyManager } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import type { Me } from '@/lib/api/client';
import { translate, type Locale } from './translations';
import { localizedDates } from './dates';

/** The language a signed-out visitor picked; once signed in, the account's language wins. */
export const GuestLocale = createContext<Locale>('ar');

export function useTranslation() {
  const guestLocale = useContext(GuestLocale);
  const client = useContext(QueryClientContext);
  const subscribe = useCallback(
    (listener: () => void) => {
      if (!client) return () => undefined;
      const notify = notifyManager.batchCalls(listener);
      return client.getQueryCache().subscribe((event) => {
        const key = event.query.queryKey as readonly unknown[];
        if (key[0] === 'me') notify();
      });
    },
    [client],
  );
  const snapshot = useCallback((): Locale => {
    const user = client?.getQueryData<Me>(['me'])?.user;
    if (!user) return guestLocale;
    return user.locale === 'en' ? 'en' : 'ar';
  }, [client, guestLocale]);
  const locale = useSyncExternalStore(subscribe, snapshot, () => 'ar' as const);
  return useMemo(
    () => ({
      locale,
      dir: locale === 'en' ? ('ltr' as const) : ('rtl' as const),
      dates: localizedDates(locale),
      currency: (code: string) => {
        const labels: Record<string, string> = {
          EGP: locale === 'en' ? 'EGP' : 'ج.م',
          SAR: locale === 'en' ? 'SAR' : 'ر.س',
          USD: '$',
          EUR: '€',
        };
        return labels[code] ?? code;
      },
      t: (text: string) => translate(locale, text),
    }),
    [locale],
  );
}
