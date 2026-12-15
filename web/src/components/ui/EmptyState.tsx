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
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <div className="mb-2 grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600">
        {icon}
      </div>
      <h3 className="text-h3">{title}</h3>
      <p className="max-w-sm text-caption text-ink-600">{body}</p>
      {action}
    </div>
  );
}
