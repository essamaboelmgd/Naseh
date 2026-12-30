import { cn } from '@/lib/cn';

export function chipClass(selected: boolean, className?: string) {
  return cn(
    'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-pill border px-3.5 text-caption-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:text-ink-400 disabled:hover:border-line-default [&_svg]:size-4',
    selected
      ? 'border-ink-900 bg-ink-900 text-white'
      : 'border-line-default bg-bg-surface text-ink-900 hover:border-ink-400',
    className,
  );
}
