import { CalendarDays } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { FieldShell } from './Field';
import { controlClass } from './field-style';

/** A date-only field written as "15 ديسمبر 2026"; the browser's own picker sits invisibly on top. */
export function DayField({
  label,
  value,
  onChange,
  error,
  max,
  placeholder = 'اختار التاريخ',
}: {
  label: string;
  /** A yyyy-mm-dd key, or empty. */
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  max?: string;
  placeholder?: string;
}) {
  const { dates, t } = useTranslation();
  return (
    <FieldShell label={label} error={error}>
      {({ id, describedBy, invalid }) => (
        <div className={controlClass(invalid, 'relative flex items-center gap-2.5')}>
          <CalendarDays className="size-5 shrink-0 text-ink-400" aria-hidden />
          <span
            aria-hidden
            className={
              value ? 'truncate text-body text-ink-900' : 'truncate text-body text-ink-400'
            }
          >
            {value
              ? dates.keyLong(value)
              : placeholder === 'اختار التاريخ'
                ? t(placeholder)
                : placeholder}
          </span>
          <input
            id={id}
            type="date"
            value={value}
            max={max}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            onChange={(event) => {
              onChange(event.target.value);
            }}
            onClick={(event) => {
              event.currentTarget.showPicker();
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </div>
      )}
    </FieldShell>
  );
}
