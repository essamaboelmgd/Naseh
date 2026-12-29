import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import type { Recurring } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { KIND_ICON, KIND_TONE } from './kind-icons';
import { RecurringActions } from './RecurringActions';
import {
  FREQUENCY_LABEL,
  KIND_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  dueLabel,
  installmentText,
} from './recurring-labels';

export function RecurringRow({ item }: { item: Recurring }) {
  const { t: tr, locale: uiLocale, dates } = useTranslation();
  const finished = item.status === 'FINISHED';
  const { installment } = item;
  return (
    <li className="flex flex-col gap-3 rounded-md border border-line-default bg-bg-surface p-4">
      <div className="flex items-start gap-3">
        <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Link to={`/recurring/${item.id}`} className="truncate text-body-strong hover:underline">
            {item.name}
          </Link>
          <span className="truncate text-caption text-ink-600">
            {tr(KIND_LABEL[item.kind])} · {tr(FREQUENCY_LABEL[item.frequency])}
            {item.account && ` · ${item.account.name}`}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Money value={item.amount} currency={item.currency} />
          <span
            className={cn(
              'text-caption',
              item.status === 'OVERDUE' ? 'text-danger-600' : 'text-ink-600',
            )}
          >
            {finished
              ? say('خلص', 'Done')
              : `${dueLabel(item.daysUntilDue, uiLocale)} · ${dates.key(item.nextDueDate)}`}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={STATUS_TONE[item.status]}>{tr(STATUS_LABEL[item.status])}</Badge>
        {installment && item.totalInstallments && (
          <div className="flex min-w-40 flex-1 items-center gap-2">
            <div
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={installment.progressPercent}
              aria-label={say(`أقساط ${item.name}`, `Installments for ${item.name}`)}
              className="h-2 flex-1 overflow-hidden rounded-pill bg-bg-soft"
            >
              <div
                className="h-full rounded-pill bg-info-500"
                style={{ width: `${Math.max(2, installment.progressPercent)}%` }}
              />
            </div>
            <span className="text-caption text-ink-600 tabular">
              {installmentText(installment, item.totalInstallments)}
            </span>
          </div>
        )}
      </div>
      {!finished && <RecurringActions item={item} />}
    </li>
  );
}
