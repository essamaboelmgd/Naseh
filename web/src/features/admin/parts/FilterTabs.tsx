import { cn } from '@/lib/cn';

export interface FilterTab<T extends string> {
  value: T;
  label: string;
  count?: number | undefined;
}

export function FilterTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly FilterTab<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(tab.value)}
            className={cn(
              'inline-flex h-11 items-center gap-2 rounded-pill px-4 text-caption-medium transition-colors',
              active
                ? 'bg-ink-900 text-white'
                : 'border border-line-default bg-bg-surface text-ink-600 hover:text-ink-900',
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn('tabular', active ? 'opacity-75' : 'text-ink-600')}>
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
