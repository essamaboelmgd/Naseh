import { TriangleAlert } from 'lucide-react';
import { formatAmount } from '@/lib/format';
import { useDialogBudget } from './use-dialog-budget';
import type { TransactionForm } from './use-transaction-form';

export function BudgetWarning({ form }: { form: TransactionForm }) {
  const budget = useDialogBudget(form);
  if (!budget || form.amount === null || form.amount <= budget.remaining) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2.5 rounded-field bg-warning-50 px-3.5 py-3 text-caption-medium"
    >
      <TriangleAlert className="size-[18px] shrink-0 text-warning-700" aria-hidden />
      {budget.remaining > 0
        ? `دي هتعدّي ميزانية ${budget.name} — فاضلك فيها ${formatAmount(budget.remaining)} ج.م`
        : `ميزانية ${budget.name} خلصت خلاص`}
    </p>
  );
}
