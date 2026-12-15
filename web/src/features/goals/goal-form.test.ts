import { describe, expect, it } from 'vitest';
import {
  initialContribution,
  initialGoalState,
  toContributionBody,
  toGoalBody,
  validateContribution,
  validateGoal,
} from './goal-form';

describe('goal form', () => {
  it('asks for a name and a target', () => {
    expect(validateGoal(initialGoalState())).toEqual({
      name: 'اكتب اسم للهدف.',
      target: 'اكتب مبلغ أكبر من صفر.',
    });
  });

  it('turns pounds into piastres and an empty deadline into null', () => {
    const body = toGoalBody({
      ...initialGoalState(),
      name: ' مصيف ',
      target: '8000',
      monthly: '500.5',
    });
    expect(body).toMatchObject({
      name: 'مصيف',
      targetAmount: 800_000,
      monthlyContribution: 50_050,
      deadline: null,
      note: null,
    });
  });

  it('allows an empty monthly contribution but not a bad one', () => {
    const base = { ...initialGoalState(), name: 'هدف', target: '100' };
    expect(validateGoal(base)).toEqual({});
    expect(validateGoal({ ...base, monthly: 'abc' }).monthly).toBeDefined();
  });
});

describe('contribution form', () => {
  it('needs a positive amount', () => {
    expect(validateContribution(initialContribution())).toBeDefined();
    expect(validateContribution(initialContribution('250'))).toBeUndefined();
  });

  it('leaves the time to the server for today and sends the account when picked', () => {
    const now = new Date(2026, 11, 15);
    const state = { ...initialContribution('250', now), accountId: 'acc-1' };
    expect(toContributionBody('DEPOSIT', state, '2026-12-15')).toEqual({
      type: 'DEPOSIT',
      amount: 25_000,
      accountId: 'acc-1',
      note: null,
    });
    expect(
      toContributionBody('WITHDRAWAL', { ...state, day: '2026-12-01' }, '2026-12-15'),
    ).toHaveProperty('occurredAt');
  });
});
