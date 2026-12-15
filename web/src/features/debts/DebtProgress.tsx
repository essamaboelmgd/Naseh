import { cn } from '@/lib/cn';
import type { Debt } from '@/lib/api/client';
import { paidPercent } from './debt-labels';

interface DebtProgressProps {
  debt: Pick<Debt, 'paid' | 'amount' | 'direction' | 'status'>;
  label: string;
  className?: string;
}

/** How much of the debt is paid; green when it comes back to the user, red when the user owes. */
export function DebtProgress({ debt, label, className }: DebtProgressProps) {
  const percent = paidPercent(debt);
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
      className={cn('h-2 overflow-hidden rounded-pill bg-bg-soft', className)}
    >
      <div
        className={cn(
          'h-full rounded-pill',
          debt.direction === 'LENT' ? 'bg-brand-500' : 'bg-danger-500',
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
