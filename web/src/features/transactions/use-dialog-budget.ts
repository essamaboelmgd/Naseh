import { useBudgets } from '@/features/finance/hooks';
import { budgetFor } from './budget-match';
import type { TransactionForm } from './use-transaction-form';

/** The budget a new expense is about to count towards, with what the API says is left of it. */
export function useDialogBudget({ state, editing }: TransactionForm) {
  const budgets = useBudgets();
  if (editing || state.type !== 'EXPENSE' || !state.categoryId || !state.occurredAt) return null;
  return (
    budgetFor(
      budgets.data?.budgets ?? [],
      state.categoryId,
      new Date(state.occurredAt).toISOString(),
    ) ?? null
  );
}
