import { cn } from '@/lib/cn';

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  label: string;
  /** Stretches the segments across the whole row. */
  block?: boolean;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  block = false,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('rounded-pill bg-bg-soft p-1', block ? 'flex' : 'inline-flex self-start')}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              onChange(option.value);
            }}
            className={cn(
              'h-[33px] rounded-pill px-4 whitespace-nowrap transition-colors',
              block && 'flex-1',
              active
                ? 'bg-bg-surface text-body-strong text-ink-900'
                : 'text-caption-medium text-ink-600 hover:text-ink-900',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
