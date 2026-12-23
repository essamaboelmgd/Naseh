import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

const digitsOnly = (value: string) =>
  value.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)).replace(/\D/g, '');

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  invalid?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  label: string;
}

export function CodeInput({
  value,
  onChange,
  length = 6,
  invalid,
  disabled,
  autoFocus,
  label,
}: CodeInputProps) {
  const { t } = useTranslation();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? '');

  const focus = (index: number) =>
    inputs.current[Math.max(0, Math.min(length - 1, index))]?.focus();

  const write = (index: number, typed: string) => {
    const clean = digitsOnly(typed);
    if (!clean) return;
    const next = (value.slice(0, index) + clean + value.slice(index + clean.length)).slice(
      0,
      length,
    );
    onChange(next);
    focus(index + clean.length);
  };

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const target = digits[index] ? index : index - 1;
      onChange(value.slice(0, Math.max(0, target)) + value.slice(target + 1));
      focus(target);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focus(index + 1);
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focus(index - 1);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = digitsOnly(event.clipboardData.getData('text')).slice(0, length);
    if (pasted) {
      onChange(pasted);
      focus(pasted.length);
    }
  };

  return (
    <div dir="ltr" role="group" aria-label={label} className="flex justify-between gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          value={digit}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          disabled={disabled}
          autoFocus={autoFocus && index === 0}
          aria-label={`${t('الرقم')} ${index + 1}`}
          aria-invalid={invalid || undefined}
          onChange={(event) => {
            write(index, event.target.value.slice(digit ? 1 : 0) || event.target.value);
          }}
          onKeyDown={(event) => {
            onKeyDown(index, event);
          }}
          onPaste={onPaste}
          onFocus={(event) => {
            event.target.select();
          }}
          className={cn(
            'tabular h-[60px] w-[54px] min-w-0 flex-1 rounded-sm border-[1.5px] text-center text-number-m transition-colors focus:border-2 focus:border-brand-500 focus:bg-bg-surface focus:outline-none',
            invalid
              ? 'border-danger-500 bg-danger-50 text-danger-500'
              : 'border-transparent bg-bg-soft',
          )}
        />
      ))}
    </div>
  );
}
