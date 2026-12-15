import { describe, expect, it } from 'vitest';
import { initialPlanState, toPlanBody, validatePlan } from './plan-form';

const settings = {
  strategy: 'RULE_50_30_20' as const,
  savingsPercent: 20,
  expectedIncome: null,
  emergencyMonths: 6,
};

describe('plan form', () => {
  it('starts from the saved settings', () => {
    expect(initialPlanState({ ...settings, expectedIncome: 1_200_000 })).toEqual({
      strategy: 'RULE_50_30_20',
      savingsPercent: '20',
      expectedIncome: '12000',
      emergencyMonths: '6',
    });
  });

  it('rejects out-of-range values', () => {
    const state = { ...initialPlanState(settings), savingsPercent: '120', emergencyMonths: '0' };
    expect(Object.keys(validatePlan(state)).sort()).toEqual(['emergencyMonths', 'savingsPercent']);
  });

  it('sends an empty income as null so the server derives it', () => {
    expect(toPlanBody(initialPlanState(settings))).toEqual({
      strategy: 'RULE_50_30_20',
      savingsPercent: 20,
      expectedIncome: null,
      emergencyMonths: 6,
    });
  });
});
