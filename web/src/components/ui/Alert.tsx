import { CircleAlert } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-center gap-2.5 rounded-field bg-danger-50 px-4 py-3 text-caption-medium text-danger-500"
    >
      <CircleAlert className="size-[18px] shrink-0" aria-hidden />
      {message}
    </p>
  );
}

/** A whole page that could not load: the empty-state card with a warning tile instead of a stray line. */
export function PageError({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto w-full max-w-xl rounded-md border border-line-default bg-bg-surface">
      <div role="alert" className="flex flex-col items-center gap-2 px-6 py-10 text-center">
        <div className="mb-2 grid size-14 place-items-center rounded-full bg-danger-50 text-danger-500">
          <CircleAlert className="size-6" aria-hidden />
        </div>
        <h3 className="text-h3">{t('حصلت مشكلة')}</h3>
        <p className="max-w-sm text-caption text-ink-600">{message}</p>
      </div>
    </div>
  );
}
