import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface FilterSelectProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  icon: ReactNode;
  className: string;
  /** Show only the icon, for the round buttons on phones. */
  iconOnly?: boolean;
}

/** A chip that opens the browser's own list of options. */
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  icon,
  className,
  iconOnly = false,
}: FilterSelectProps) {
  return (
    <span className={cn('relative focus-within:ring-2 focus-within:ring-brand-500', className)}>
      {icon}
      {!iconOnly && (
        <span aria-hidden className="max-w-40 truncate">
          {options.find((option) => option.value === value)?.label}
        </span>
      )}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
