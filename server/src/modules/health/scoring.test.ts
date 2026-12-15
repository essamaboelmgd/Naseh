import { describe, expect, it } from 'vitest';
import { labelOf, scoreHealth, type HealthInputs } from './scoring.js';

const healthy: HealthInputs = {
  income: 1_200_000,
  spending: 960_000,
  expectedIncome: 1_200_000,
  obligations: 336_000,
  borrowed: 0,
  overdueDebts: 0,
  emergencySaved: 900_000,
  monthlySpending: 300_000,
  emergencyTargetMonths: 3,
  budgets: ['ON_TRACK', 'ON_TRACK'],
};

const part = (inputs: HealthInputs, key: string) =>
  scoreHealth(inputs).components.find((entry) => entry.key === key)!;

describe('scoreHealth', () => {
  it('gives a full score when every part is on target', () => {
    const result = scoreHealth(healthy);
    expect(result.score).toBe(100);
    expect(result.label).toBe('EXCELLENT');
    expect(result.focus).toBeNull();
    expect(result.components.map((c) => c.weight).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('is deterministic', () => {
    expect(scoreHealth(healthy)).toEqual(scoreHealth({ ...healthy }));
  });

  describe('savings rate', () => {
    it('scales linearly up to the 20% target', () => {
      const half = part({ ...healthy, spending: 1_080_000 }, 'SAVINGS_RATE');
      expect(half.value).toBe(10);
      expect(half.score).toBe(50);
      expect(half.reason.code).toBe('BELOW_TARGET');
    });

    it('scores zero when spending exceeds income', () => {
      const none = part({ ...healthy, spending: 1_500_000 }, 'SAVINGS_RATE');
      expect(none.score).toBe(0);
      expect(none.reason.code).toBe('NOT_SAVING');
    });

    it('is left out when there is no income', () => {
      const none = part({ ...healthy, income: 0 }, 'SAVINGS_RATE');
      expect(none.score).toBeNull();
      expect(none.status).toBe('UNKNOWN');
    });
  });

  describe('emergency fund', () => {
    it('measures months of spending covered against the target', () => {
      const fund = part({ ...healthy, emergencySaved: 450_000 }, 'EMERGENCY_FUND');
      expect(fund.value).toBe(1.5);
      expect(fund.score).toBe(50);
    });

    it('caps at 100 above the target', () => {
      expect(part({ ...healthy, emergencySaved: 9_000_000 }, 'EMERGENCY_FUND').score).toBe(100);
    });

    it('is left out when no spending exists to measure against', () => {
      expect(part({ ...healthy, monthlySpending: 0 }, 'EMERGENCY_FUND').score).toBeNull();
    });
  });

  describe('debt load', () => {
    it('is perfect with no debt, even with no income', () => {
      expect(part({ ...healthy, expectedIncome: 0 }, 'DEBT_LOAD').score).toBe(100);
    });

    it('drops with months of income owed and hits zero at three', () => {
      expect(part({ ...healthy, borrowed: 1_200_000 }, 'DEBT_LOAD').score).toBe(67);
      expect(part({ ...healthy, borrowed: 3_600_000 }, 'DEBT_LOAD').score).toBe(0);
    });

    it('is penalised for overdue debts', () => {
      const overdue = part({ ...healthy, borrowed: 600_000, overdueDebts: 2 }, 'DEBT_LOAD');
      expect(overdue.score).toBe(Math.round(100 - 50 / 3 - 30));
      expect(overdue.reason.code).toBe('OVERDUE');
    });

    it('scores zero with debt and no income', () => {
      const none = part({ ...healthy, borrowed: 100_000, expectedIncome: 0 }, 'DEBT_LOAD');
      expect(none.score).toBe(0);
    });
  });

  describe('fixed costs', () => {
    it('is perfect up to 35% of income and zero from 60%', () => {
      expect(part({ ...healthy, obligations: 420_000 }, 'FIXED_COSTS').score).toBe(100);
      expect(part({ ...healthy, obligations: 720_000 }, 'FIXED_COSTS').score).toBe(0);
      expect(part({ ...healthy, obligations: 570_000 }, 'FIXED_COSTS').score).toBe(
        Math.round(100 - ((47.5 - 35) / 25) * 100),
      );
    });

    it('is left out without an expected income', () => {
      expect(part({ ...healthy, expectedIncome: 0 }, 'FIXED_COSTS').score).toBeNull();
    });
  });

  describe('budget adherence', () => {
    it('averages one point per budget: on track, near and over', () => {
      const mixed = part({ ...healthy, budgets: ['ON_TRACK', 'NEAR', 'OVER'] }, 'BUDGET_ADHERENCE');
      expect(mixed.score).toBe(53);
      expect(mixed.reason).toMatchObject({ code: 'OVER', params: { over: 1, total: 3 } });
    });

    it('is left out with no budgets, so it cannot drag the total down', () => {
      const result = scoreHealth({ ...healthy, budgets: [] });
      expect(result.components.find((c) => c.key === 'BUDGET_ADHERENCE')?.score).toBeNull();
      expect(result.score).toBe(100);
    });
  });

  it('weights the available parts only', () => {
    const result = scoreHealth({ ...healthy, income: 0, monthlySpending: 0, budgets: [] });
    expect(result.score).toBe(100);
  });

  it('has no score when only the debt part can be judged', () => {
    const result = scoreHealth({
      ...healthy,
      income: 0,
      expectedIncome: 0,
      monthlySpending: 0,
      budgets: [],
      borrowed: 5,
    });
    expect(result.components.filter((c) => c.score !== null)).toHaveLength(1);
    expect(result.score).toBeNull();
    expect(result.label).toBeNull();
  });

  it('points at the part that costs the most and only below 80', () => {
    const result = scoreHealth({
      ...healthy,
      emergencySaved: 0,
      spending: 1_200_000,
      budgets: ['OVER'],
    });
    expect(result.score).toBeLessThan(80);
    expect(result.focus).toBe('SAVINGS_RATE');
    const fine = scoreHealth({ ...healthy, emergencySaved: 450_000 });
    expect(fine.score).toBeGreaterThanOrEqual(80);
    expect(fine.focus).toBeNull();
  });

  it('labels the bands at 80, 60 and 40', () => {
    expect([100, 80, 79, 60, 59, 40, 39, 0].map(labelOf)).toEqual([
      'EXCELLENT',
      'EXCELLENT',
      'GOOD',
      'GOOD',
      'FAIR',
      'FAIR',
      'POOR',
      'POOR',
    ]);
  });
});
