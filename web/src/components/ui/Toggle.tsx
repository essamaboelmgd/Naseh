import { cn } from '@/lib/cn';

/** The 46 x 28 switch of the design: brand green when on, a soft track with a white knob when off. */
export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        onChange(!checked);
      }}
      className={cn(
        'relative h-7 w-[46px] shrink-0 rounded-pill transition-colors disabled:opacity-50',
        checked ? 'bg-brand-500' : 'bg-line-default',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute top-[3px] size-[22px] rounded-full bg-white shadow-sm transition-[inset-inline-start]',
          checked ? 'start-[21px]' : 'start-[3px]',
        )}
      />
    </button>
  );
}
