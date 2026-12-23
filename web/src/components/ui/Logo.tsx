import { useId } from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function LogoMark({
  className,
  inverted = false,
}: {
  className?: string;
  /** A white tile with a green check, for use on the green surfaces. */
  inverted?: boolean;
}) {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 120 120" className={cn('size-9 shrink-0', className)} aria-hidden>
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="120"
          y2="120"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#22D493" />
          <stop offset="1" stopColor="#0BA566" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="30" fill={inverted ? '#fff' : `url(#${gradientId})`} />
      <path
        d="M28 62C30.67 80.67 39.67 90 55 90C69 90 82 72 94 36"
        stroke={inverted ? '#0BA566' : '#fff'}
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="52" cy="44" r="9" fill="#FFC53D" />
    </svg>
  );
}

/** `lockup` is the large form with the latin name under the wordmark, used before sign-in. */
export function Logo({ className, lockup = false }: { className?: string; lockup?: boolean }) {
  const { locale } = useTranslation();
  return (
    <span className={cn('inline-flex items-center', lockup ? 'gap-3.5' : 'gap-2.5', className)}>
      <LogoMark className={lockup ? 'size-14' : undefined} />
      <span className={cn('flex flex-col', lockup ? 'items-start' : 'items-end')}>
        <span
          className={cn(
            'font-[family-name:var(--font-wordmark)] leading-none font-bold text-ink-900',
            lockup ? 'text-[40px]' : 'text-[24px]',
          )}
        >
          {locale === 'en' ? 'Naseh' : 'ناصح'}
        </span>
        {lockup && (
          <span dir="ltr" className="text-body tracking-[0.18em] text-ink-600">
            naseh
          </span>
        )}
      </span>
    </span>
  );
}
