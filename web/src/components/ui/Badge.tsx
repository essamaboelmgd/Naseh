import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'brand' | 'neutral' | 'warning' | 'danger' | 'info' | 'accent' | 'ink';

const tones: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-600',
  neutral: 'bg-bg-soft text-ink-600',
  warning: 'bg-warning-50 text-warning-700',
  danger: 'bg-danger-50 text-danger-500',
  info: 'bg-info-50 text-info-500',
  accent: 'bg-accent-50 text-warning-700',
  ink: 'bg-ink-900 text-white',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-pill px-2 py-1 text-micro whitespace-nowrap [&_svg]:size-3',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
