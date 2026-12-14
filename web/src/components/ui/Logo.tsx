import { useId } from 'react';
import { cn } from '@/lib/cn';

export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg viewBox="0 0 120 120" className={cn('size-9', className)} aria-hidden>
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
      <rect width="120" height="120" rx="30" fill={`url(#${gradientId})`} />
      <path
        d="M28 62C30.67 80.67 39.67 90 55 90C69 90 82 72 94 36"
        stroke="#fff"
        strokeWidth="12"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="52" cy="44" r="9" fill="#FFC53D" />
    </svg>
  );
}

export function Logo({
  className,
  tone = 'dark',
}: {
  className?: string;
  tone?: 'dark' | 'light';
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span
        className={cn(
          'font-[family-name:var(--font-wordmark)] text-[26px] leading-none font-bold',
          tone === 'light' ? 'text-white' : 'text-ink-900',
        )}
      >
        ناصح
      </span>
    </span>
  );
}
