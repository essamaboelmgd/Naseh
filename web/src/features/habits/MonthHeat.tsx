import { Check } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { fromDateKey } from '@/lib/date-key';
import type { HabitDay, HabitMonth } from './habits-api';
import { WEEK_ORDER, columnOf, dayNumber, sampleDate } from './habit-days';
import { percentText } from './habit-text';

function heat({ percent }: HabitDay) {
  if (percent === null) return 'border-dashed border-line-default text-ink-600';
  if (percent === 100) return 'border-brand-600 bg-brand-600 text-bg-surface';
  if (percent >= 50) return 'border-brand-600 bg-brand-50 text-ink-900';
  if (percent > 0) return 'border-brand-600/40 bg-brand-50 text-ink-900';
  return 'border-line-default bg-bg-soft text-ink-900';
}

export function MonthHeat({
  data,
  selected,
  onSelect,
}: {
  data: HabitMonth;
  selected: string | undefined;
  onSelect: (date: string) => void;
}) {
  const { t: tr, dates } = useTranslation();
  const lead = data.days[0] ? columnOf(data.days[0].date) : 0;
  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="text-h3">{tr('شهرك')}</h2>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEK_ORDER.map((weekday) => (
          <span key={weekday} aria-hidden className="truncate text-micro text-ink-600">
            {dates.weekdayShort(fromDateKey(sampleDate(weekday)).toISOString())}
          </span>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <span key={index} aria-hidden />
        ))}
        {data.days.map((day) => (
          <button
            key={day.date}
            type="button"
            disabled={day.date > data.today}
            aria-pressed={day.date === selected}
            aria-label={`${dates.key(day.date)}، ${percentText(day.percent)}`}
            onClick={() => onSelect(day.date)}
            className={cn(
              'flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xs border',
              heat(day),
              day.date === selected && 'outline-2 outline-offset-1 outline-ink-900',
              day.date > data.today && 'opacity-40',
            )}
          >
            <span className="tabular text-caption-medium">{dayNumber(day.date)}</span>
            {day.percent === 100 ? (
              <Check className="size-3" strokeWidth={3} aria-hidden />
            ) : (
              <span className="tabular text-[9px]" dir="ltr">
                {day.percent === null ? '' : percentText(day.percent)}
              </span>
            )}
          </button>
        ))}
      </div>
    </Card>
  );
}
