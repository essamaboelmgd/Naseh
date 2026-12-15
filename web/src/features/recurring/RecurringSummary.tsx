import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Recurring, RecurringList } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { dueLabel } from './recurring-labels';
import { HOME_CURRENCY } from './recurring-totals';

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
}: {
  items: readonly Recurring[];
  summary: RecurringList['summary'];
  month: string;
  unpaid: number;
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
        label="الأسبوع ده"
        note={
          summary.overdueCount > 0 ? `${formatCount(summary.overdueCount)} متأخر` : 'مفيش متأخر'
        }
        noteClassName={summary.overdueCount > 0 ? 'text-danger-500' : 'text-brand-600'}
      >
        <p className="tabular text-number-l">{formatCount(summary.dueThisWeek)} دفعة</p>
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
