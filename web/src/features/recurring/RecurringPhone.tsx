import { useTranslation } from '@/lib/i18n/useTranslation';
import { Clock } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import type { Recurring, RecurringCalendar } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatCount } from '@/lib/format';
import { DUE_SOON_NOUN, countNoun } from '@/lib/plural';
import { say } from '@/lib/i18n/ui-text';
import { addDays, fromDateKey, todayKey } from '@/lib/date-key';
import { KIND_ICON, KIND_TONE } from './kind-icons';
import { dueLabel, installmentText } from './recurring-labels';

const DAYS_SHOWN = 7;
const WEEKDAY_NAMES = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];

/** What the month's payments add up to, with how many are close. */
export function RecurringHero({
  monthly,
  paid,
  month,
  soon,
}: {
  monthly: number;
  paid: number;
  month: string;
  soon: number;
}) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex flex-col items-start gap-2.5 p-[18px]">
      <div className="flex w-full items-center justify-between gap-3">
        <p className="text-body text-ink-600">
          {say(`هتدفع ${month} تقريبًا`, `${month} payments (approx.)`)}
        </p>
        {soon > 0 && (
          <Badge tone="warning" className="gap-1">
            <Clock aria-hidden />
            {countNoun(soon, DUE_SOON_NOUN)}
          </Badge>
        )}
      </div>
      <Money value={monthly} size="l" className="gap-1.5" />
      <div
        role="progressbar"
        aria-label={tr('اتدفع من التزامات الشهر')}
        aria-valuemin={0}
        aria-valuemax={monthly}
        aria-valuenow={Math.min(paid, monthly)}
        className="h-2 w-full overflow-hidden rounded-pill bg-bg-soft"
      >
        <div
          className="h-full rounded-pill bg-brand-500"
          style={{ width: `${monthly > 0 ? Math.min(100, (paid / monthly) * 100) : 0}%` }}
        />
      </div>
      <p className="tabular text-caption text-ink-600">
        {say(
          `دفعت ${formatAmount(paid)} من ${formatAmount(monthly)}`,
          `Paid ${formatAmount(paid)} of ${formatAmount(monthly)}`,
        )}
      </p>
    </Card>
  );
}

/** The next seven days, a dot under each one with something to pay. */
export function DayStrip({ calendar }: { calendar: RecurringCalendar | undefined }) {
  const { dates, locale, t: tr } = useTranslation();
  const today = todayKey();
  const busy = new Set((calendar?.items ?? []).map((entry) => entry.date));
  return (
    <ol className="grid grid-cols-7 gap-2">
      {Array.from({ length: DAYS_SHOWN }, (_, index) => {
        const key = addDays(today, index);
        const date = fromDateKey(key);
        return (
          <li
            key={key}
            className={cn(
              'flex h-[62px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[16px] border',
              index === 0
                ? 'border-ink-900 bg-ink-900 text-white'
                : 'border-line-default bg-bg-surface',
            )}
          >
            <span className={cn('text-micro', index === 0 ? 'text-white/85' : 'text-ink-600')}>
              {locale === 'en'
                ? dates.weekdayShort(date.toISOString())
                : tr(WEEKDAY_NAMES[date.getDay()] ?? '')}
            </span>
            <span className="tabular text-h3">{formatCount(date.getDate())}</span>
            <span
              aria-hidden
              className={cn(
                'size-1 rounded-full',
                busy.has(key) ? 'bg-warning-500' : 'bg-transparent',
              )}
            />
          </li>
        );
      })}
    </ol>
  );
}

const FREQUENCY_SHORT: Record<Recurring['frequency'], string> = {
  WEEKLY: 'أسبوعي',
  MONTHLY: 'شهري',
  QUARTERLY: 'كل 3 شهور',
  YEARLY: 'سنوي',
};

function subtitle(item: Recurring, tr: (text: string) => string) {
  const day = `${tr('يوم')} ${formatCount(fromDateKey(item.nextDueDate).getDate())}`;
  if (item.installment && item.totalInstallments) {
    return `${installmentText(item.installment, item.totalInstallments)} · ${day}`;
  }
  return `${tr(item.kind === 'SUBSCRIPTION' ? 'اشتراك' : FREQUENCY_SHORT[item.frequency])} · ${day}`;
}

export function RecurringRows({ items }: { items: readonly Recurring[] }) {
  const { locale: uiLocale, t: tr } = useTranslation();
  return (
    <Card className="p-4">
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.id}>
            <Link to={`/recurring/${item.id}`} className="flex items-center gap-3">
              <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-strong">{item.name}</span>
                <span className="truncate text-caption text-ink-600">{subtitle(item, tr)}</span>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Money value={item.amount} currency={item.currency} />
                <Badge
                  tone={
                    item.status === 'OVERDUE'
                      ? 'danger'
                      : item.status === 'DUE_SOON'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {dueLabel(item.daysUntilDue, uiLocale)}
                </Badge>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
