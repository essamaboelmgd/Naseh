import { QueryClientContext, notifyManager } from '@tanstack/react-query';
import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import type { Me } from '@/lib/api/client';
import { translate, type Locale } from './translations';
import { localizedDates } from './dates';

export function useTranslation() {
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
  const snapshot = useCallback(
    (): Locale => (client?.getQueryData<Me>(['me'])?.user.locale === 'en' ? 'en' : 'ar'),
    [client],
  );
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
