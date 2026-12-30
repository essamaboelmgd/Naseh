import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** One option out of a few, as a whole tappable card with its radio at the far end. */
export function ChoiceCard({
  name,
  checked,
  onSelect,
  children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        'flex min-h-14 cursor-pointer items-center gap-3 rounded-field border px-4 py-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-500',
        checked
          ? 'border-brand-500 bg-brand-50'
          : 'border-line-default bg-bg-surface hover:border-ink-400',
      )}
    >
      <span className="flex min-w-0 flex-1 items-center justify-between gap-3">{children}</span>
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="size-5 shrink-0 accent-brand-600"
      />
    </label>
  );
}
