import { useState, type KeyboardEvent } from 'react';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { HabitMonth } from './habits-api';
import type { Toggle } from './habits-hooks';
import {
  canTick,
  cellState,
  dayNumber,
  lastOpenDay,
  stateLabel,
  weeksOf,
  type CellState,
} from './habit-days';
import { percentText } from './habit-text';
import { ICONS } from './habit-icons';
import { CellMark } from './BoardCell';
import { useCenterChild } from './useCenterChild';

const LEGEND: CellState[] = ['done', 'missed', 'open', 'off', 'future'];
const sticky = 'sticky start-0 z-10 w-48 min-w-48 bg-bg-surface pe-2 text-start';
const weekStart = 'border-s border-line-default ps-1';

export function MonthBoard({
  data,
  onToggle,
}: {
  data: HabitMonth;
  onToggle: (change: Toggle) => void;
}) {
  const { t: tr, dates, dir } = useTranslation();
  const { days, habits, today } = data;
  const weeks = weeksOf(days);
  const starts = new Set(weeks.map((week) => week[0]?.date));
  const anchor = lastOpenDay(days, today);
  const [focus, setFocus] = useState<{ row: number; column: number } | null>(null);
  const anchorColumn = Math.max(
    0,
    days.findIndex((day) => day.date === anchor),
  );
  // The month may be shorter, or a habit gone, since the cell was focused.
  const current = {
    row: Math.min(focus?.row ?? 0, habits.length - 1),
    column: Math.min(focus?.column ?? anchorColumn, days.length - 1),
  };
  const scroller = useCenterChild<HTMLDivElement>(data.month);

  const move = (event: KeyboardEvent<HTMLButtonElement>, row: number, column: number) => {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const next = {
      row: row + (event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0),
      column: column + (event.key === forward ? 1 : event.key === back ? -1 : 0),
    };
    if (next.row === row && next.column === column) return;
    event.preventDefault();
    const target = scroller.current?.querySelector<HTMLElement>(
      `[data-cell="${next.row}-${next.column}"]`,
    );
    target?.focus();
  };

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-h3">{tr('لوحة الشهر')}</h2>
      <div ref={scroller} className="relative overflow-x-auto pb-2">
        <table role="grid" aria-label={tr('لوحة الشهر')} className="border-collapse text-center">
          <thead>
            <tr>
              <th rowSpan={2} scope="col" className={sticky}>
                <span className="text-caption-medium text-ink-600">{tr('العادة')}</span>
              </th>
              {weeks.map((week, index) => (
                <th
                  key={week[0]?.date}
                  colSpan={week.length}
                  scope="colgroup"
                  className={cn('text-micro whitespace-nowrap text-ink-600', weekStart)}
                >
                  {week.length > 1
                    ? say(`أسبوع ${index + 1}`, `Week ${index + 1}`)
                    : say(`${index + 1}`, `${index + 1}`)}
                </th>
              ))}
              <th rowSpan={2} scope="col" className="min-w-24 ps-3 text-caption-medium">
                {tr('الإنجاز')}
              </th>
            </tr>
            <tr>
              {days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  data-center={day.date === anchor || undefined}
                  className={cn(
                    'tabular w-8 min-w-8 py-1 text-micro',
                    day.date === today ? 'font-bold text-brand-600' : 'text-ink-600',
                    starts.has(day.date) && weekStart,
                  )}
                >
                  {dayNumber(day.date)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit, row) => {
              const Icon = ICONS[habit.icon].icon;
              return (
                <tr key={habit.id}>
                  <th scope="row" className={sticky}>
                    <span className="flex w-46 items-center gap-2">
                      <Icon className="size-4 shrink-0 text-brand-600" aria-hidden />
                      <span className="truncate text-caption-medium" title={habit.title}>
                        {habit.title}
                      </span>
                    </span>
                  </th>
                  {days.map((day, column) => {
                    const state = cellState(habit, day.date, today);
                    const enabled = canTick(habit, day.date, today);
                    return (
                      <td key={day.date} className={cn('p-0', starts.has(day.date) && weekStart)}>
                        <button
                          type="button"
                          data-cell={`${row}-${column}`}
                          tabIndex={current.row === row && current.column === column ? 0 : -1}
                          aria-pressed={state === 'done'}
                          aria-disabled={!enabled}
                          aria-label={`${habit.title}، ${dates.key(day.date)}، ${stateLabel(state)}`}
                          onFocus={() => setFocus({ row, column })}
                          onKeyDown={(event) => move(event, row, column)}
                          onClick={() => {
                            if (enabled)
                              onToggle({ id: habit.id, date: day.date, done: state !== 'done' });
                          }}
                          className={cn(
                            'grid size-8 place-items-center rounded-full',
                            enabled ? 'hover:bg-bg-soft' : 'cursor-default',
                          )}
                        >
                          <CellMark state={state} />
                        </button>
                      </td>
                    );
                  })}
                  <td className="ps-3">
                    <span className="tabular text-caption-medium" dir="ltr">
                      {percentText(habit.percent)}
                    </span>
                    <span aria-hidden className="mt-1 block h-1.5 rounded-pill bg-bg-soft">
                      <span
                        className="block h-full rounded-pill bg-brand-500"
                        style={{ width: `${habit.percent ?? 0}%` }}
                      />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-default">
              <th scope="row" className={sticky}>
                <span className="text-caption-medium text-ink-600">{tr('نسبة اليوم %')}</span>
              </th>
              {days.map((day) => (
                <td
                  key={day.date}
                  className={cn(
                    'tabular pt-2 text-[10px] text-ink-600',
                    starts.has(day.date) && weekStart,
                  )}
                >
                  {day.percent ?? '–'}
                </td>
              ))}
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <ul className="flex flex-wrap gap-4 text-caption text-ink-600">
        {LEGEND.map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <CellMark state={state} />
            {stateLabel(state)}
          </li>
        ))}
      </ul>
    </Card>
  );
}
