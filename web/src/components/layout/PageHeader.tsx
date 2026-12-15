import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function PageHeader({
  title,
  description,
  action,
  deskDescription = false,
  className,
}: {
  title: string;
  description?: string | undefined;
  action?: ReactNode;
  /** Phones show the title alone; the line stays for screen readers. */
  deskDescription?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn('mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3', className)}
    >
      <div className="flex flex-col gap-0.5">
        <h1 className="text-h1 tracking-[-0.01em]">{title}</h1>
        {description && (
          <p className={cn('text-body text-ink-600', deskDescription && 'max-lg:sr-only')}>
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}
