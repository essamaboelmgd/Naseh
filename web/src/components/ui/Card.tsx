import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-md border border-line-default bg-bg-surface shadow-[0_3px_14px_-10px_var(--color-ink-900)]',
        className,
      )}
      {...rest}
    />
  );
}

export function CardHeader({
  title,
  action,
  description,
}: {
  title: string;
  action?: ReactNode;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-h3">{title}</h2>
        {description && <p className="text-caption text-ink-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}
