import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Card } from '@/components/ui/Card';
import { useRecurringCalendar } from '@/features/finance/hooks';
import { formatAmount, formatCount } from '@/lib/format';
import { messageFor, type RecurringCalendar } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { PAYMENT_NOUN, countNoun } from '@/lib/plural';
import { say } from '@/lib/i18n/ui-text';
import { addDays, fromDateKey, monthEnd, monthStart, toDateKey, todayKey } from '@/lib/date-key';
import { KIND_ICON } from './kind-icons';

type Entry = RecurringCalendar['items'][number];

/** Weeks start on Saturday in Egypt. */
const WEEKDAYS = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'];
const CHIPS_PER_DAY = 2;

const weekdayIndex = (date: Date) => (date.getDay() + 1) % 7;

/** Every day of the weeks the month touches, so the grid has no holes. */
function gridDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const start = addDays(toDateKey(first), -weekdayIndex(first));
  const total = weekdayIndex(first) + last.getDate();
  const weeks = Math.ceil(total / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(start, index));
}

export function MonthCalendar() {
  const { t: tr, dates } = useTranslation();
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const calendar = useRecurringCalendar(
    monthStart(cursor.year, cursor.month),
    monthEnd(cursor.year, cursor.month),
  );
  const today = todayKey();
  const byDate = new Map<string, Entry[]>();
  for (const entry of calendar.data?.items ?? []) {
    byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry]);
  }

  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-5 p-[18px]">
      <div className="flex items-center justify-between">
        <h2 className="text-h3">{dates.keyMonth(cursor.year, cursor.month)}</h2>
        <div className="flex">
          <NavButton
            label={tr('الشهر اللي فات')}
            onClick={() => shift(-1)}
            icon={<ChevronRight className="ltr:rotate-180" />}
          />
          <NavButton
            label={tr('الشهر الجاي')}
            onClick={() => shift(1)}
            icon={<ChevronLeft className="ltr:rotate-180" />}
          />
        </div>
      </div>
      <ErrorNote message={calendar.isError ? messageFor(calendar.error) : null} />
      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((day) => (
          <span key={day} className="px-2 pb-1.5 text-caption-medium text-ink-600">
            {tr(day)}
          </span>
        ))}
        {gridDays(cursor.year, cursor.month).map((key) => (
          <DayCell
            key={key}
            dayKey={key}
            inMonth={fromDateKey(key).getMonth() === cursor.month}
            isToday={key === today}
            entries={byDate.get(key) ?? []}
          />
        ))}
      </div>
    </Card>
  );
}

function NavButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full border border-line-default bg-bg-surface hover:bg-bg-soft [&_svg]:size-5"
    >
      {icon}
    </button>
  );
}

function DayCell({
  dayKey,
  inMonth,
  isToday,
  entries,
}: {
  dayKey: string;
  inMonth: boolean;
  isToday: boolean;
  entries: Entry[];
}) {
  const { dates } = useTranslation();
  const day = fromDateKey(dayKey).getDate();
  const hidden = entries.length - CHIPS_PER_DAY;
  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  return (
    <div
      role="group"
      aria-label={`${dates.keyLong(dayKey)}${
        entries.length
          ? ` · ${say(
              `${countNoun(entries.length, PAYMENT_NOUN)} بمجموع ${formatAmount(total)}`,
              `${countNoun(entries.length, PAYMENT_NOUN)} totaling ${formatAmount(total)}`,
            )}`
          : ''
      }`}
      className={cn(
        'flex min-h-24 min-w-0 flex-col gap-1 rounded-sm border p-2',
        isToday ? 'border-brand-500 bg-brand-50' : 'border-line-default bg-bg-surface',
      )}
    >
      <span
        className={cn(
          'tabular text-body-strong',
          isToday ? 'text-brand-600' : inMonth ? 'text-ink-900' : 'text-ink-400',
        )}
      >
        {formatCount(day)}
      </span>
      {entries.slice(0, CHIPS_PER_DAY).map((entry) => (
        <EntryChip
          key={`${entry.recurring.id}-${entry.date}`}
          entry={entry}
          overdue={dayKey < todayKey()}
        />
      ))}
      {hidden > 0 && <span className="text-micro text-ink-600">+{formatCount(hidden)}</span>}
    </div>
  );
}

function EntryChip({ entry, overdue }: { entry: Entry; overdue: boolean }) {
  const Icon = KIND_ICON[entry.recurring.kind];
  return (
    <Link
      to={`/recurring/${entry.recurring.id}`}
      title={`${entry.recurring.name} · ${formatAmount(entry.amount)}`}
      className={cn(
        'flex h-[26px] min-w-0 items-center gap-1 rounded-pill px-2 text-caption-medium [&_svg]:size-3.5 [&_svg]:shrink-0',
        overdue ? 'bg-danger-50 text-danger-600' : 'bg-warning-50 text-ink-900',
      )}
    >
      <Icon aria-hidden />
      <span className="truncate">{entry.recurring.name}</span>
    </Link>
  );
}
