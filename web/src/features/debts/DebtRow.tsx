import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Money } from '@/features/finance/Money';
import type { Debt } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { debtDueLabel, DIRECTION_LABEL, STATUS_LABEL, STATUS_TONE } from './debt-labels';
import { DebtProgress } from './DebtProgress';

interface DebtRowProps {
  debt: Debt;
  selecting?: boolean;
  selected?: boolean;
  onToggle?: (debt: Debt) => void;
  showPerson?: boolean;
}

export function DebtRow({ debt, selecting, selected, onToggle, showPerson }: DebtRowProps) {
  const { t: tr, locale: uiLocale } = useTranslation();
  const settled = debt.status === 'SETTLED';
  const overdue = debt.status === 'OVERDUE';
  return (
    <li className="flex items-start gap-3 px-4 py-4">
      {selecting && (
        <input
          type="checkbox"
          aria-label={say(`حدد ${debt.title}`, `Select ${debt.title}`)}
          className="mt-1 size-5 shrink-0 accent-brand-500"
          checked={selected ?? false}
          disabled={settled}
          onChange={() => {
            onToggle?.(debt);
          }}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <Link to={`/debts/${debt.id}`} className="truncate text-body-strong hover:underline">
              {debt.title}
            </Link>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-600">
              {showPerson && <span>{debt.person.name}</span>}
              <span className={cn(overdue && 'text-danger-600')}>
                {debtDueLabel(debt, uiLocale)}
              </span>
              {debt.groupName && <span>· {debt.groupName}</span>}
            </span>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Money value={debt.remaining} currency={debt.currency} />
            <Badge tone={STATUS_TONE[debt.status]}>{tr(STATUS_LABEL[debt.status])}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <DebtProgress
            debt={debt}
            label={say(`سداد ${debt.title}`, `Repayment for ${debt.title}`)}
            className="flex-1"
          />
          <span className="text-caption text-ink-600 tabular">
            <Money value={debt.paid} currency={debt.currency} size="s" className="inline-flex" />
            {tr('من')}{' '}
            <Money value={debt.amount} currency={debt.currency} size="s" className="inline-flex" />
            <span className="sr-only"> ({tr(DIRECTION_LABEL[debt.direction])})</span>
          </span>
        </div>
      </div>
    </li>
  );
}
