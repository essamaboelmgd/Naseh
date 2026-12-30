import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

/** Waiting, failed with a retry, or the data: the three states every admin page has. */
export function QueryView<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending) return <PageSpinner />;
  if (query.isError)
    return (
      <div className="flex flex-col items-center gap-4">
        <PageError message={messageFor(query.error)} />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t('جرّب تاني')}
        </Button>
      </div>
    );
  return children(query.data);
}
