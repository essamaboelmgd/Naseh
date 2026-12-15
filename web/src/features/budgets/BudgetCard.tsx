import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import type { Budget } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { BudgetBar } from './BudgetBar';
import { PERIOD_LABEL, STATUS_BADGE, STATUS_LABEL, daysLeftLabel } from './budget-status';

export function BudgetCard({ budget }: { budget: Budget }) {
  const over = budget.remaining < 0;
  return (
    <Link to={`/budgets/${budget.id}`} className="block">
      <Card className="flex h-full flex-col gap-4 p-5 transition-colors hover:border-ink-400">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-h3">{budget.name}</h2>
            <span className="truncate text-caption text-ink-600">
              {PERIOD_LABEL[budget.period]} · {budget.categories.map((c) => c.name).join('، ')}
            </span>
          </div>
          <Badge tone={STATUS_BADGE[budget.status]}>{STATUS_LABEL[budget.status]}</Badge>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <Money value={budget.spent} size="m" />
          <span className="flex items-baseline gap-1 text-caption text-ink-600">
            من <Money value={budget.amount} size="s" className="text-ink-900" />
          </span>
        </div>
        <BudgetBar budget={budget} />
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-600">
          {over ? (
            <span className="inline-flex items-baseline gap-1 text-danger-500">
              زيادة <Money value={-budget.remaining} size="s" />
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-baseline gap-1">
              باقي <Money value={budget.remaining} size="s" className="text-ink-900" />
              {' · '}تقدر تصرف{' '}
              <Money value={budget.dailyAllowance} size="s" className="text-ink-900" /> في اليوم
            </span>
          )}
          <span>
            {daysLeftLabel(budget.daysLeft)} · {formatCount(budget.percent)}%
          </span>
        </div>
      </Card>
    </Link>
  );
}
