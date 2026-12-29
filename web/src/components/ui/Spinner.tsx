import { useTranslation } from '@/lib/i18n/useTranslation';
import { cn } from '@/lib/cn';

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-5 animate-spin', className)} aria-hidden>
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.2"
        strokeWidth="3"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PageSpinner() {
  const { t } = useTranslation();
  return (
    <div
      className="grid min-h-[50vh] place-items-center text-brand-500"
      role="status"
      aria-label={t('جاري التحميل')}
    >
      <Spinner className="size-7" />
    </div>
  );
}
