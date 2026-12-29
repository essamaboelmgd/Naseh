import { useTranslation } from '@/lib/i18n/useTranslation';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Recurring, RecurringList } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { SUBSCRIPTION_NOUN, countNoun } from '@/lib/plural';
import { dueLabel } from './recurring-labels';
import { HOME_CURRENCY, paidNote } from './recurring-totals';
import { say } from '@/lib/i18n/ui-text';

function subscriptionsOf(items: readonly Recurring[]) {
  const active = items.filter(
    (item) =>
      item.kind === 'SUBSCRIPTION' && item.status !== 'FINISHED' && item.currency === HOME_CURRENCY,
  );
  return {
    count: active.length,
    monthly: active.reduce((sum, item) => sum + item.monthlyEquivalent, 0),
  };
}

export function RecurringSummary({
  items,
  summary,
  month,
  unpaid,
  unpaidCount,
}: {
  items: readonly Recurring[];
  summary: RecurringList['summary'];
  month: string;
  unpaid: number;
  /** Payments still to make this month, once the calendar has loaded. */
  unpaidCount: number | undefined;
}) {
  const { t: tr, locale: uiLocale } = useTranslation();
  const next = items
    .filter((item) => item.status !== 'FINISHED')
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const subscriptions = subscriptionsOf(items);
  return (
    <StatGrid>
      <StatPanel label={say(`التزامات ${month}`, `${month} commitments`)} note={tr('تقريبًا')}>
        <Money value={summary.monthlyTotal} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel
        label={tr('اتدفع')}
        note={paidNote(summary.paidCount, unpaidCount, uiLocale)}
        noteClassName="text-brand-600"
      >
        <Money value={summary.paidThisMonth} size="l" className="gap-1.5 text-brand-600" />
      </StatPanel>
      <StatPanel
        label={tr('لسه')}
        note={next && `${tr('أقربها')} ${next.name} ${dueLabel(next.daysUntilDue, uiLocale)}`}
      >
        <Money value={unpaid} size="l" className={cn('gap-1.5')} />
      </StatPanel>
      <StatPanel label={tr('اشتراكات')} note={countNoun(subscriptions.count, SUBSCRIPTION_NOUN)}>
        <Money value={subscriptions.monthly} size="l" className="gap-1.5" />
      </StatPanel>
    </StatGrid>
  );
}
