import { useTranslation } from '@/lib/i18n/useTranslation';
import { useId, type ReactNode } from 'react';
import { currencyLabel } from '@/features/finance/labels';
import { cn } from '@/lib/cn';

interface AmountFieldProps {
  value: string;
  currency: string;
  error?: string | undefined;
  hint: ReactNode;
  onChange: (value: string) => void;
}

/** The big centred number the dialog opens on. */
export function AmountField({ value, currency, error, hint, onChange }: AmountFieldProps) {
  const { t: translateCopy } = useTranslation();
  const id = useId();
  return (
    <div className="flex flex-col items-center gap-1 py-3.5">
      <label htmlFor={id} className="sr-only">
        {translateCopy('المبلغ')}
      </label>
      <div className="flex items-end justify-center gap-2">
        <input
          id={id}
          inputMode="decimal"
          dir="ltr"
          autoFocus
          autoComplete="off"
          placeholder="0"
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
          style={{ width: `${Math.max(1, value.length) + 0.2}ch` }}
          className={cn(
            'tabular max-w-64 rounded-sm bg-transparent text-center text-number-xl outline-none placeholder:text-ink-600 focus-visible:outline-2 focus-visible:outline-brand-600',
            error && 'text-danger-500',
          )}
          onChange={(event) => {
            onChange(event.target.value);
          }}
        />
        <span className="pb-1 text-h3 text-ink-600">{currencyLabel(currency)}</span>
      </div>
      <div
        id={`${id}-hint`}
        className={cn('text-caption', error ? 'text-danger-500' : 'text-ink-600')}
      >
        {error ?? hint}
      </div>
    </div>
  );
}
