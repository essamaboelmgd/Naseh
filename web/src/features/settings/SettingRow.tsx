import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function SettingRow({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  note: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xs bg-bg-soft">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="flex min-w-[110px] flex-1 flex-col">
        <span className="text-body-strong">{title}</span>
        {note && <span className="text-caption text-ink-600">{note}</span>}
      </div>
      {children}
    </div>
  );
}
