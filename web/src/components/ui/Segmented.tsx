import { cn } from '@/lib/cn';

interface SegmentedProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string; note?: string }[];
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
            tabIndex={active ? 0 : -1}
            onKeyDown={(event) => {
              const index = options.findIndex((item) => item.value === value);
              const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
              const delta =
                event.key === 'ArrowDown'
                  ? 1
                  : event.key === 'ArrowUp'
                    ? -1
                    : event.key === 'ArrowRight'
                      ? rtl
                        ? -1
                        : 1
                      : event.key === 'ArrowLeft'
                        ? rtl
                          ? 1
                          : -1
                        : 0;
              if (!delta) return;
              event.preventDefault();
              const next = options[(index + delta + options.length) % options.length];
              if (!next) return;
              onChange(next.value);
              const buttons = event.currentTarget.parentElement?.querySelectorAll('button');
              buttons?.[(index + delta + options.length) % options.length]?.focus();
            }}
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
            {option.note && (
              <span className="ms-1.5 text-micro font-semibold text-violet-600">{option.note}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
