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
      custom: false,
      essentials: '50',
      wants: '30',
      savings: '20',
      investmentPercent: '0',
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
      allocation: null,
      investmentPercent: 0,
      savingsPercent: 20,
      expectedIncome: null,
      emergencyMonths: 6,
    });
  });

  it('preserves custom allocation and investment when saving other settings', () => {
    const state = initialPlanState({
      ...settings,
      allocation: { essentials: 60, wants: 20, savings: 20 },
      investmentPercent: 35,
    });
    expect(validatePlan(state)).toEqual({});
    expect(toPlanBody({ ...state, emergencyMonths: '8' })).toMatchObject({
      allocation: { essentials: 60, wants: 20, savings: 20 },
      investmentPercent: 35,
      emergencyMonths: 8,
    });
    expect(toPlanBody({ ...state, custom: false }).allocation).toBeNull();
  });

  it('rejects invalid custom totals and percentages', () => {
    const state = {
      ...initialPlanState(settings),
      custom: true,
      savings: '10',
      investmentPercent: '101',
    };
    expect(Object.keys(validatePlan(state)).sort()).toEqual(['allocation', 'investmentPercent']);
    expect(
      validatePlan({ ...state, essentials: '٦٠', savings: '١٠', investmentPercent: '50' }),
    ).toEqual({});
    expect(validatePlan({ ...state, savingsPercent: '0' }).savingsPercent).toBeTruthy();
  });
});
