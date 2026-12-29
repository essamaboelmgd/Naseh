import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { Budget } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatPiastres, formatWholeAmount } from '@/lib/format';
import { BudgetBar } from './BudgetBar';
import { BudgetIcon } from './BudgetIcon';
import { STATUS_BADGE, tileBadge } from './budget-status';

export function BudgetCard({ budget }: { budget: Budget }) {
  const { t: tr, currency } = useTranslation();
  const over = budget.status === 'OVER';
  return (
    <Link to={`/budgets/${budget.id}`} className="block">
      <Card
        className={cn(
          'flex h-full flex-col gap-3 p-[18px] transition-colors',
          over ? 'border-danger-500!' : 'hover:border-ink-400',
        )}
      >
        <div className="flex items-center gap-2.5">
          <BudgetIcon budget={budget} />
          <h2 className="min-w-0 flex-1 truncate text-body-strong">{budget.name}</h2>
          <Badge tone={STATUS_BADGE[budget.status]}>{tr(tileBadge(budget))}</Badge>
        </div>
        <div className="tabular flex items-end gap-1.5">
          <span className="text-number-m">{formatAmount(budget.spent)}</span>
          <span className="text-caption-medium text-ink-600">
            {tr('من')} {formatAmount(budget.amount)}
          </span>
        </div>
        <BudgetBar budget={budget} size="md" />
        <p className={cn('tabular text-caption', over ? 'text-danger-500' : 'text-ink-600')}>
          {over
            ? say(
                `عدّيت بـ ${formatPiastres(-budget.remaining)}`,
                `Over by ${formatPiastres(-budget.remaining, currency('EGP'))}`,
              )
            : say(
                `فاضل ${formatPiastres(budget.remaining)} · ${formatWholeAmount(budget.dailyAllowance)} في اليوم`,
                `${formatPiastres(budget.remaining, currency('EGP'))} left · ${formatWholeAmount(budget.dailyAllowance)} per day`,
              )}
        </p>
      </Card>
    </Link>
  );
}
