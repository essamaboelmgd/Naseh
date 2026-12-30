import type { ReactNode } from 'react';
import { SelectMenu } from '@/components/ui/SelectMenu';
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

/** A chip, or a round button on phones, that opens a list of choices. */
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
    <SelectMenu
      title={label}
      value={value}
      options={options}
      onChange={(event) => onChange(event.target.value)}
      className={cn('outline-none focus-visible:ring-2 focus-visible:ring-brand-500', className)}
    >
      {(chosen) => (
        <>
          {icon}
          <span className={iconOnly ? 'sr-only' : 'max-w-40 truncate'}>{chosen?.label}</span>
        </>
      )}
    </SelectMenu>
  );
}
