import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';

/** The four-up row of figures under a page title; two per row on phones. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">{children}</div>;
}

/** A small label, one big figure, and an optional caption in a status colour. */
export function StatPanel({
  label,
  children,
  note,
  noteClassName,
}: {
  label: string;
  children: ReactNode;
  note?: ReactNode;
  noteClassName?: string;
}) {
  return (
    <Card className="flex min-w-0 flex-col items-start gap-1.5 p-[18px]">
      <p className="text-caption-medium text-ink-600">{label}</p>
      {children}
      {note ? <p className={cn('text-caption', noteClassName ?? 'text-ink-600')}>{note}</p> : null}
    </Card>
  );
}
