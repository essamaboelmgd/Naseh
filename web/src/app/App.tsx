import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router';
import { ApiError, session } from '@/lib/api/client';
import { ThemeSync } from '@/features/settings/ThemeSync';
import { useTranslation } from '@/lib/i18n/useTranslation';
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

export function App() {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    void session.refresh();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <DocumentLocale />
      <ThemeSync />
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
