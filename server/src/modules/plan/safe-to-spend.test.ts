import { describe, expect, it } from 'vitest';
import { safeToSpend } from './safe-to-spend.js';

const base = {
  expectedIncome: 1_200_000,
  obligations: 540_000,
  goalContributions: 240_000,
  spentBeforeToday: 0,
  spentToday: 0,
  daysLeft: 10,
};

describe('safeToSpend', () => {
  it('shares what is left after obligations and goals over the days left', () => {
    const result = safeToSpend(base);
    expect(result.pool).toBe(420_000);
    expect(result.dailyAllowance).toBe(42_000);
    expect(result.availableToday).toBe(42_000);
    expect(result.status).toBe('OK');
  });

  it('takes today spending off today only, and recomputes from the day start', () => {
    const result = safeToSpend({ ...base, spentBeforeToday: 60_000, spentToday: 18_000 });
    expect(result.dailyAllowance).toBe(36_000);
    expect(result.availableToday).toBe(18_000);
    expect(result.remaining).toBe(342_000);
  });

  it('reports today used up while the period is still positive', () => {
    const result = safeToSpend({ ...base, spentToday: 50_000 });
    expect(result.availableToday).toBe(0);
    expect(result.status).toBe('TODAY_USED');
  });

  it('never goes negative once over, and says by how much', () => {
    const result = safeToSpend({ ...base, spentBeforeToday: 500_000 });
    expect(result.dailyAllowance).toBe(0);
    expect(result.availableToday).toBe(0);
    expect(result.overspent).toBe(80_000);
    expect(result.status).toBe('OVER');
  });

  it('treats zero or negative days left as the last day', () => {
    expect(safeToSpend({ ...base, daysLeft: 0 }).dailyAllowance).toBe(420_000);
    expect(safeToSpend({ ...base, daysLeft: -3 }).dailyAllowance).toBe(420_000);
  });

  it('has nothing to spend when obligations and goals exceed the income', () => {
    const result = safeToSpend({ ...base, obligations: 1_200_000 });
    expect(result.pool).toBe(-240_000);
    expect(result.dailyAllowance).toBe(0);
    expect(result.status).toBe('OVER');
  });

  it('flags a missing income instead of pretending', () => {
    const result = safeToSpend({ ...base, expectedIncome: 0 });
    expect(result.status).toBe('NO_INCOME');
    expect(result.dailyAllowance).toBe(0);
  });

  it('floors the daily share', () => {
    expect(safeToSpend({ ...base, expectedIncome: 800_000, daysLeft: 3 }).dailyAllowance).toBe(
      6_666,
    );
  });
});
