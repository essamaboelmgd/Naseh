import { TriangleAlert } from 'lucide-react';
import { formatAmount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useDialogBudget } from './use-dialog-budget';
import type { TransactionForm } from './use-transaction-form';

export function BudgetWarning({ form }: { form: TransactionForm }) {
  const { locale } = useTranslation();
  const budget = useDialogBudget(form);
  if (!budget || form.amount === null || form.amount <= budget.remaining) return null;
  return (
    <p
      role="status"
      className="flex items-center gap-2.5 rounded-field bg-warning-50 px-3.5 py-3 text-caption-medium"
    >
      <TriangleAlert className="size-[18px] shrink-0 text-warning-700" aria-hidden />
      {locale === 'en'
        ? budget.remaining > 0
          ? `This exceeds the ${budget.name} budget. ${formatAmount(budget.remaining)} EGP remains.`
          : `The ${budget.name} budget has been used up.`
        : budget.remaining > 0
          ? say(
              `دي هتعدّي ميزانية ${budget.name} — فاضلك فيها ${formatAmount(budget.remaining)} ج.م`,
              `This will exceed the ${budget.name} budget. ${formatAmount(budget.remaining)} EGP remains.`,
            )
          : say(`ميزانية ${budget.name} خلصت خلاص`, `The ${budget.name} budget is used up.`)}
    </p>
  );
}
