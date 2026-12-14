import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { useRecurringCalendar } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { messageFor, type RecurringCalendar } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import {
  formatKeyLong,
  formatMonth,
  monthEnd,
  monthStart,
  toDateKey,
  todayKey,
} from '@/lib/date-key';
import { formatAmount, formatCount } from '@/lib/format';

type Entry = RecurringCalendar['items'][number];

const WEEKDAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const KIND_DOT: Record<Entry['recurring']['kind'], string> = {
  BILL: 'bg-warning-500',
  SUBSCRIPTION: 'bg-violet-500',
  INSTALLMENT: 'bg-info-500',
};

/** Weeks start on Saturday in Egypt. */
const weekdayIndex = (date: Date) => (date.getDay() + 1) % 7;

export function CalendarView() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);
  const from = monthStart(cursor.year, cursor.month);
  const to = monthEnd(cursor.year, cursor.month);
  const calendar = useRecurringCalendar(from, to);
  const today = todayKey();

  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    setSelected(null);
  };

  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const offset = weekdayIndex(new Date(cursor.year, cursor.month, 1));
  const items = calendar.data?.items ?? [];
  const byDate = new Map<string, Entry[]>();
  for (const entry of items) byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry]);
  const listed = selected ? items.filter((entry) => entry.date === selected) : items;

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="الشهر اللي فات"
          onClick={() => {
            shift(-1);
          }}
          className="grid size-10 place-items-center rounded-full hover:bg-bg-soft"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <h2 className="text-h3">{formatMonth(cursor.year, cursor.month)}</h2>
        <button
          type="button"
          aria-label="الشهر الجاي"
          onClick={() => {
            shift(1);
          }}
          className="grid size-10 place-items-center rounded-full hover:bg-bg-soft"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      </div>

      <ErrorNote message={calendar.isError ? messageFor(calendar.error) : null} />

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1 text-center text-micro text-ink-400">
            {day}
          </span>
        ))}
        {Array.from({ length: offset }, (_, index) => (
          <span key={`blank-${String(index)}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const key = toDateKey(new Date(cursor.year, cursor.month, index + 1));
          const entries = byDate.get(key) ?? [];
          const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
          const active = selected === key;
          return (
            <button
              key={key}
              type="button"
              disabled={entries.length === 0}
              aria-pressed={active}
              aria-label={`${formatKeyLong(key)}${entries.length ? ` · ${formatCount(entries.length)} دفعة` : ''}`}
              onClick={() => {
                setSelected(active ? null : key);
              }}
              className={cn(
                'flex min-h-14 flex-col items-center justify-start gap-1 rounded-sm border p-1 text-caption transition-colors sm:min-h-20',
                active ? 'border-ink-900 bg-ink-900 text-white' : 'border-transparent',
                !active && entries.length > 0 && 'bg-bg-soft hover:border-ink-400',
                key === today && !active && 'border-brand-500',
              )}
            >
              <span className="tabular">{formatCount(index + 1)}</span>
              {entries.length > 0 && (
                <>
                  <span className="flex gap-0.5" aria-hidden>
                    {entries.slice(0, 3).map((entry) => (
                      <span
                        key={`${entry.recurring.id}-${entry.date}`}
                        className={cn('size-1.5 rounded-full', KIND_DOT[entry.recurring.kind])}
                      />
                    ))}
                  </span>
                  <span className="hidden text-micro tabular sm:block" dir="ltr">
                    {formatAmount(total)}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {listed.length === 0 ? (
        <p className="text-body text-ink-600">مفيش مدفوعات في الشهر ده.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line-default">
          {listed.map((entry) => (
            <li
              key={`${entry.recurring.id}-${entry.date}`}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  to={`/recurring/${entry.recurring.id}`}
                  className="truncate text-body-strong hover:underline"
                >
                  {entry.recurring.name}
                </Link>
                <span className="text-caption text-ink-600">{formatKeyLong(entry.date)}</span>
              </div>
              <Money value={entry.amount} currency={entry.currency} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
