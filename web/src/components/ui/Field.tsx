import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface FieldShellProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

function FieldShell({ label, hint, error, children }: FieldShellProps) {
  const id = useId();
  const message = error ?? hint;
  const describedBy = message ? `${id}-message` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body-strong text-ink-900">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {message && (
        <p
          id={describedBy}
          className={cn('text-caption', error ? 'text-danger-500' : 'text-ink-600')}
        >
          {message}
        </p>
      )}
    </div>
  );
}

const control =
  'h-12 w-full rounded-sm border bg-bg-surface px-4 text-body text-ink-900 placeholder:text-ink-400 transition-colors focus:border-ink-900 focus:outline-none';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string;
  hint?: string;
  error?: string | undefined;
  addon?: ReactNode;
}

export function Input({ label, hint, error, addon, className, ...rest }: InputProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className="relative flex">
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cn(
              control,
              invalid ? 'border-danger-500' : 'border-line-default',
              addon && 'pl-20',
              className,
            )}
            {...rest}
          />
          {addon && (
            <span
              dir="ltr"
              className="pointer-events-none absolute inset-y-1.5 left-1.5 flex items-center rounded-[8px] bg-bg-soft px-3 text-body-strong text-ink-600"
            >
              {addon}
            </span>
          )}
        </div>
      )}
    </FieldShell>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string | undefined;
  options: readonly { value: string; label: string }[];
}

export function Select({ label, hint, error, options, className, ...rest }: SelectProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(
            control,
            invalid ? 'border-danger-500' : 'border-line-default',
            'appearance-none',
            className,
          )}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}
