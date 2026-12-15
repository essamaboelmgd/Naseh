import type { Budget } from '@/lib/api/client';

/** The budget watching this category whose current period covers the moment. */
export function budgetFor(budgets: readonly Budget[], categoryId: string, occurredAt: string) {
  const at = new Date(occurredAt).getTime();
  return budgets.find(
    (budget) =>
      !budget.archived &&
      budget.categories.some((category) => category.id === categoryId) &&
      at >= new Date(budget.range.start).getTime() &&
      at < new Date(budget.range.end).getTime(),
  );
}
