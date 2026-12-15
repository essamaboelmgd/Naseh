import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A panel title with its text link at the far side. */
export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <h2 className="text-h3">{title}</h2>
      <span className="text-caption-medium text-brand-600 [&_a:hover]:underline">{action}</span>
    </div>
  );
}
