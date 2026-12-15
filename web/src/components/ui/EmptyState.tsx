import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function EmptyState({
  icon,
  title,
  body,
  action,
  large = false,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
  /** The first-run version: a bigger tile and heading. */
  large?: boolean;
}) {
  return (
    <div
      className={cn('flex flex-col items-center gap-2 px-6 text-center', large ? 'py-16' : 'py-10')}
    >
      <div
        className={cn(
          'mb-2 grid place-items-center bg-brand-50 text-brand-600',
          large ? 'size-[88px] rounded-[28px] [&_svg]:size-10' : 'size-14 rounded-full',
        )}
      >
        {icon}
      </div>
      <h3 className={large ? 'text-h1' : 'text-h3'}>{title}</h3>
      <p className={cn('text-ink-600', large ? 'max-w-lg text-body' : 'max-w-sm text-caption')}>
        {body}
      </p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
