import type { Budget } from '@/lib/api/client';

export interface Totals {
  budgeted: number;
  spent: number;
  percent: number;
  remaining: number;
  perDay: number;
  over: Budget[];
}

export function totalsOf(
  budgets: Budget[],
  summary: { totalBudgeted: number; totalSpent: number },
) {
  const { totalBudgeted: budgeted, totalSpent: spent } = summary;
  return {
    budgeted,
    spent,
    percent: budgeted > 0 ? Math.round((spent / budgeted) * 100) : 0,
    remaining: budgeted - spent,
    perDay: budgets.reduce((sum, budget) => sum + budget.dailyAllowance, 0),
    over: budgets.filter((budget) => budget.status === 'OVER'),
  };
}
