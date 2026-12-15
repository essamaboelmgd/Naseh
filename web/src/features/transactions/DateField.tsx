import { CalendarDays } from 'lucide-react';
import { FieldShell } from '@/components/ui/Field';
import { controlClass } from '@/components/ui/field-style';
import { formatRelativeDay, formatTime } from '@/lib/format';

/** Reads "النهارده · 11:05ص"; the browser's own picker sits invisibly on top. */
export function DateField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const shown = value ? `${formatRelativeDay(value)} · ${formatTime(value)}` : 'اختار التاريخ';
  return (
    <FieldShell label="التاريخ">
      {({ id }) => (
        <div className={controlClass(false, 'relative flex items-center gap-2.5')}>
          <CalendarDays className="size-5 shrink-0 text-ink-400" aria-hidden />
          <span aria-hidden className="truncate text-body text-ink-400">
            {shown}
          </span>
          <input
            id={id}
            type="datetime-local"
            value={value}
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
