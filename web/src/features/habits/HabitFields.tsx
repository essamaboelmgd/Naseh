import { useState } from 'react';
import { Segmented } from '@/components/ui/Segmented';
import { cn } from '@/lib/cn';
import { fromDateKey } from '@/lib/date-key';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { HABIT_ICONS, type HabitIconKey } from './habits-api';
import { WEEK_ORDER, sampleDate } from './habit-days';
import { EVERY_DAY } from './habit-form';
import { ICONS } from './habit-icons';

export function IconPicker({
  value,
  onChange,
}: {
  value: HabitIconKey;
  onChange: (value: HabitIconKey) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <fieldset>
      <legend className="mb-2 text-caption-medium">{tr('الأيقونة')}</legend>
      <div className="grid grid-cols-5 gap-2">
        {HABIT_ICONS.map((key) => {
          const Icon = ICONS[key].icon;
          return (
            <label
              key={key}
              className="relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm border-2 border-line-default p-1 text-center has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:font-semibold has-focus-visible:outline-2 has-focus-visible:outline-brand-500"
            >
              <input
                type="radio"
                name="habit-icon"
                value={key}
                checked={value === key}
                onChange={() => onChange(key)}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              <Icon className="size-5 text-brand-600" aria-hidden />
              <span className="text-micro">{tr(ICONS[key].label)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function WeekdayPicker({
  value,
  error,
  onChange,
}: {
  value: number[];
  error: string | undefined;
  onChange: (value: number[]) => void;
}) {
  const { t: tr, dates } = useTranslation();
  const [custom, setCustom] = useState(value.length < EVERY_DAY.length);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-caption-medium">{tr('أيام العادة')}</span>
      <Segmented
        label={tr('أيام العادة')}
        value={custom ? 'custom' : 'all'}
        options={[
          { value: 'all', label: tr('كل يوم') },
          { value: 'custom', label: tr('أيام معينة') },
        ]}
        onChange={(mode) => {
          setCustom(mode === 'custom');
          if (mode === 'all') onChange(EVERY_DAY);
        }}
      />
      {custom && (
        <div role="group" aria-label={tr('اختار الأيام')} className="flex flex-wrap gap-2">
          {WEEK_ORDER.map((weekday) => {
            const active = value.includes(weekday);
            return (
              <button
                key={weekday}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChange(
                    active
                      ? value.filter((day) => day !== weekday)
                      : [...value, weekday].sort((a, b) => a - b),
                  )
                }
                className={cn(
                  'min-h-11 min-w-14 rounded-pill border-2 px-3 text-caption-medium',
                  active
                    ? 'border-brand-600 bg-brand-600 text-bg-surface'
                    : 'border-line-default text-ink-600',
                )}
              >
                {dates.weekdayShort(fromDateKey(sampleDate(weekday)).toISOString())}
              </button>
            );
          })}
        </div>
      )}
      {error && <p className="text-caption text-danger-600">{error}</p>}
    </div>
  );
}
