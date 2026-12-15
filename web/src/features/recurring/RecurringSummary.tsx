import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Recurring, RecurringList } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { dueLabel } from './recurring-labels';
import { HOME_CURRENCY, paidNote } from './recurring-totals';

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
  const next = items
    .filter((item) => item.status !== 'FINISHED')
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
  const subscriptions = subscriptionsOf(items);
  return (
    <StatGrid>
      <StatPanel label={`التزامات ${month}`} note="تقريبًا">
        <Money value={summary.monthlyTotal} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel
        label="اتدفع"
        note={paidNote(summary.paidCount, unpaidCount)}
        noteClassName="text-brand-600"
      >
        <Money value={summary.paidThisMonth} size="l" className="gap-1.5 text-brand-600" />
      </StatPanel>
      <StatPanel label="لسه" note={next && `أقربها ${next.name} ${dueLabel(next.daysUntilDue)}`}>
        <Money value={unpaid} size="l" className={cn('gap-1.5')} />
      </StatPanel>
      <StatPanel label="اشتراكات" note={`${formatCount(subscriptions.count)} اشتراكات`}>
        <Money value={subscriptions.monthly} size="l" className="gap-1.5" />
      </StatPanel>
    </StatGrid>
  );
}
