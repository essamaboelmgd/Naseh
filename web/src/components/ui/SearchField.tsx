import { Search } from 'lucide-react';
import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface SearchFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'type'
> {
  label: string;
  onChange: (value: string) => void;
}

export function SearchField({ label, onChange, className, ...rest }: SearchFieldProps) {
  return (
    <label className={cn('relative flex min-w-0 items-center', className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute start-4 size-5 text-ink-400" aria-hidden />
      <input
        type="search"
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className="h-[46px] w-full rounded-sm border border-line-default bg-bg-surface ps-12 pe-4 text-body placeholder:text-ink-400 focus:border-brand-500 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
        {...rest}
      />
    </label>
  );
}
