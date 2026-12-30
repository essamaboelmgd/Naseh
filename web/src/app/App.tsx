import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router';
import { ApiError, session } from '@/lib/api/client';
import { ThemeSync } from '@/features/settings/ThemeSync';
import { setUiLocale } from '@/lib/i18n/ui-text';
import { useGuestLocale } from '@/lib/i18n/guest-locale';
import { GuestLocale, useTranslation } from '@/lib/i18n/useTranslation';
import { clearOnSignOut } from './clear-on-sign-out';
import { router } from './router';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}

function DocumentLocale() {
  const { locale, dir } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);
  return null;
}

function LocalizedRouter() {
  const { locale } = useTranslation();
  setUiLocale(locale);
  return <RouterProvider key={locale} router={router} />;
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  const guestLocale = useGuestLocale();

  useEffect(() => clearOnSignOut(queryClient), [queryClient]);

  useEffect(() => {
    void session.refresh();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <GuestLocale value={guestLocale}>
        <DocumentLocale />
        <ThemeSync />
        <LocalizedRouter />
      </GuestLocale>
    </QueryClientProvider>
  );
}
