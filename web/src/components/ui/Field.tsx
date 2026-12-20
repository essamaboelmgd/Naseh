import { ChevronDown } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { controlClass } from './field-style';

interface FieldShellProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  /** The sign-in form sets the label and hint further from its taller field. */
  roomy?: boolean;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

export function FieldShell({ label, hint, error, roomy = false, children }: FieldShellProps) {
  const id = useId();
  const message = error ?? hint;
  const describedBy = message ? `${id}-message` : undefined;
  return (
    <div data-field className={cn('flex flex-col', roomy ? 'gap-4' : 'gap-2')}>
      <label htmlFor={id} className="text-caption-medium text-ink-900">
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

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string;
  hint?: string;
  error?: string | undefined;
  /** A unit at the end of the field, such as the currency. */
  addon?: ReactNode;
  /** Sits at the start of the field. */
  icon?: ReactNode;
}

export function Input({ label, hint, error, addon, icon, className, ...rest }: InputProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className={controlClass(invalid, 'flex items-center gap-2.5')}>
          {icon && <span className="shrink-0 text-ink-400 [&_svg]:size-5">{icon}</span>}
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cn(
              'h-full min-w-0 flex-1 bg-transparent text-body text-ink-900 outline-none placeholder:text-ink-600',
              className,
            )}
            {...rest}
          />
          {addon && (
            <span dir="ltr" className="shrink-0 text-caption-medium text-ink-600">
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
  groups?: readonly { label: string; options: readonly { value: string; label: string }[] }[];
  icon?: ReactNode;
  /** A unit shown where the arrow would be. */
  addon?: ReactNode;
}

export function Select({
  label,
  hint,
  error,
  options,
  groups,
  icon,
  addon,
  className,
  ...rest
}: SelectProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className={controlClass(invalid, 'relative flex items-center gap-2.5')}>
          {icon && <span className="shrink-0 text-ink-900 [&_svg]:size-5">{icon}</span>}
          <select
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cn(
              'h-full min-w-0 flex-1 appearance-none bg-transparent pe-6 text-body-strong text-ink-900 outline-none',
              className,
            )}
            {...rest}
          >
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                className="bg-bg-surface text-ink-900"
              >
                {option.label}
              </option>
            ))}
            {groups
              ?.filter((group) => group.options.length > 0)
              .map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      className="bg-bg-surface text-ink-900"
                    >
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
          <span
            aria-hidden
            className="pointer-events-none absolute end-4 text-caption-medium text-ink-600"
          >
            {addon ?? <ChevronDown className="size-4" />}
          </span>
        </div>
      )}
    </FieldShell>
  );
}

export function Checkbox({
  label,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-3 text-body">
      <input type="checkbox" className="size-5 accent-brand-500" {...rest} />
      {label}
    </label>
  );
}
