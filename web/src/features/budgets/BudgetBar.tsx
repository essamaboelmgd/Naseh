import type { Budget } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { STATUS_BAR } from './budget-status';

export function BudgetBar({
  budget,
  tall = false,
}: {
  budget: Pick<Budget, 'percent' | 'status' | 'name'>;
  tall?: boolean;
}) {
  const width = Math.min(100, Math.max(budget.percent > 0 ? 2 : 0, budget.percent));
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, budget.percent)}
      aria-label={`${budget.name} ${formatCount(budget.percent)}%`}
      className={cn('overflow-hidden rounded-pill bg-bg-soft', tall ? 'h-2.5' : 'h-1.5')}
    >
      <div
        className={cn('h-full rounded-pill transition-[width]', STATUS_BAR[budget.status])}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
