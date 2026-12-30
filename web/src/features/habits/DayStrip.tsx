import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { fromDateKey } from '@/lib/date-key';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { HabitMonth } from './habits-api';
import { dayNumber } from './habit-days';
import { percentText } from './habit-text';
import { ProgressRing } from './ProgressRing';
import { useCenterChild } from './useCenterChild';

const arrow = 'grid size-11 place-items-center rounded-full hover:bg-bg-soft disabled:opacity-30';

export function DayStrip({
  data,
  selected,
  onSelect,
  onShift,
}: {
  data: HabitMonth;
  selected: string | undefined;
  onSelect: (date: string) => void;
  onShift: (by: number) => void;
}) {
  const { t: tr, dates } = useTranslation();
  const list = useCenterChild<HTMLDivElement>(`${data.month} ${selected ?? ''}`);
  const first = fromDateKey(`${data.month}-01`);
  return (
    <Card className="flex flex-col gap-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={tr('الشهر اللي فات')}
          onClick={() => onShift(-1)}
          className={arrow}
        >
          <ChevronRight className="size-5 ltr:rotate-180" aria-hidden />
        </button>
        <h2 className="text-h3" aria-live="polite">
          {dates.keyMonth(first.getFullYear(), first.getMonth())}
        </h2>
        <button
          type="button"
          aria-label={tr('الشهر اللي بعده')}
          disabled={data.month >= data.today.slice(0, 7)}
          onClick={() => onShift(1)}
          className={arrow}
        >
          <ChevronLeft className="size-5 ltr:rotate-180" aria-hidden />
        </button>
      </div>
      <div ref={list} role="group" aria-label={tr('الأيام')} className="flex gap-1 overflow-x-auto">
        {data.days
          .filter((day) => day.date <= data.today)
          .map((day) => {
            const active = day.date === selected;
            return (
              <button
                key={day.date}
                type="button"
                data-center={active || undefined}
                aria-pressed={active}
                aria-current={day.date === data.today ? 'date' : undefined}
                aria-label={`${dates.key(day.date)}، ${percentText(day.percent)}`}
                onClick={() => onSelect(day.date)}
                className={cn(
                  'flex w-12 shrink-0 flex-col items-center gap-1 rounded-field border-2 py-2',
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-transparent hover:bg-bg-soft',
                )}
              >
                <span className="text-micro text-ink-600">
                  {dates.weekdayShort(fromDateKey(day.date).toISOString())}
                </span>
                <ProgressRing percent={day.percent} className="size-9 text-brand-600">
                  <span className="tabular text-caption-medium text-ink-900">
                    {day.percent === 100 ? (
                      <Check className="size-4 text-brand-600" aria-hidden />
                    ) : (
                      dayNumber(day.date)
                    )}
                  </span>
                </ProgressRing>
                <span
                  aria-hidden
                  className={cn('size-1 rounded-full', day.date === data.today && 'bg-brand-600')}
                />
              </button>
            );
          })}
      </div>
    </Card>
  );
}
