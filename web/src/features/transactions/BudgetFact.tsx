import { useTranslation } from '@/lib/i18n/useTranslation';
import { useBudgets } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import type { Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { budgetFor } from './budget-match';
import { Fact } from './Fact';

/** What is left in the budget this expense counted towards, as the API reports it. */
export function BudgetFact({ transaction }: { transaction: Transaction }) {
  const { t: translateCopy } = useTranslation();
  const budgets = useBudgets();
  if (transaction.type !== 'EXPENSE' || !transaction.category) return null;
  const budget = budgetFor(
    budgets.data?.budgets ?? [],
    transaction.category.id,
    transaction.occurredAt,
  );
  if (!budget) return null;
  const over = budget.remaining < 0;
  return (
    <Fact label={translateCopy('الميزانية')}>
      <span className={cn(over && 'text-danger-500')}>
        {over ? translateCopy('عدّت بـ') : translateCopy('فاضل فيها')}{' '}
        {formatAmount(Math.abs(budget.remaining))} {currencyLabel('EGP')}
      </span>
    </Fact>
  );
}
