import { describe, expect, it } from 'vitest';
import type { Budget } from '@/lib/api/client';
import { totalsOf } from './budget-totals';

describe('budget totals', () => {
  it('takes the daily allowance from the server summary instead of adding budgets up', () => {
    const budgets = [
      { dailyAllowance: 111, status: 'OK' },
      { dailyAllowance: 222, status: 'OVER' },
    ] as Budget[];
    const totals = totalsOf(budgets, {
      totalBudgeted: 100_000,
      totalSpent: 25_000,
      dailyAllowance: 50_000,
    });
    expect(totals.perDay).toBe(50_000);
    expect(totals).toMatchObject({ percent: 25, remaining: 75_000 });
    expect(totals.over).toHaveLength(1);
  });
});
