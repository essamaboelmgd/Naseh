import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import { AdvisorSoon } from '@/features/home/SoonCards';
import { SectionHeader } from '@/features/home/SectionHeader';
import type { Recurring } from '@/lib/api/client';
import { formatKey } from '@/lib/date-key';
import { KIND_ICON, KIND_TONE } from './kind-icons';
import { dueLabel } from './recurring-labels';

/** The next payments to make, soonest first; «الكل» jumps to the full list. */
export function UpcomingPanel({ items }: { items: readonly Recurring[] }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex w-full shrink-0 flex-col gap-0.5 px-5 pb-3 pt-4 xl:w-[440px]">
      <SectionHeader
        title={tr('الجاي')}
        action={<a href="#all-payments">{tr('الكل')}</a>}
        className="pb-1"
      />
      {items.length === 0 ? (
        <p className="py-6 text-body text-ink-600">{tr('مفيش مدفوعات جاية.')}</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id}>
              <UpcomingRow item={item} />
            </li>
          ))}
        </ul>
      )}
      <div className="pt-2">
        <AdvisorSoon />
      </div>
    </Card>
  );
}

function UpcomingRow({ item }: { item: Recurring }) {
  const { locale: uiLocale } = useTranslation();
  const overdue = item.status === 'OVERDUE';
  return (
    <Link to={`/recurring/${item.id}`} className="flex items-center gap-3 py-3">
      <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body-strong">{item.name}</span>
        <span className="truncate text-caption text-ink-600">
          {formatKey(item.nextDueDate)}
          {item.account && ` · من ${item.account.name}`}
        </span>
      </div>
      <div className="flex flex-col items-end gap-1">
        <Money value={item.amount} currency={item.currency} />
        <Badge tone={overdue ? 'danger' : item.status === 'DUE_SOON' ? 'warning' : 'neutral'}>
          {dueLabel(item.daysUntilDue, uiLocale)}
        </Badge>
      </div>
    </Link>
  );
}
