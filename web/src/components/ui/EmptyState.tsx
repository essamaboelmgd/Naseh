import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="grid size-14 place-items-center rounded-md bg-brand-50 text-brand-600">
        {icon}
      </div>
      <h3 className="text-h3">{title}</h3>
      <p className="max-w-sm text-body text-ink-600">{body}</p>
      {action}
    </div>
  );
}
