import { describe, expect, it } from 'vitest';
import { initialBudgetState, toBudgetBody, toggleCategory, validateBudget } from './budget-form';

describe('budget form', () => {
  it('asks for a name, an amount and at least one category', () => {
    expect(Object.keys(validateBudget(initialBudgetState())).sort()).toEqual([
      'amount',
      'categoryIds',
      'name',
    ]);
  });

  it('rejects an alert percent outside 1 to 100', () => {
    const state = { ...initialBudgetState(), alertPercent: '120' };
    expect(validateBudget(state).alertPercent).toBeDefined();
    expect(validateBudget({ ...state, alertPercent: '0' }).alertPercent).toBeDefined();
  });

  it('builds the API body with piastres and Arabic digits', () => {
    const state = {
      ...initialBudgetState(),
      name: ' أكل ',
      amount: '٣٠٠٠',
      period: 'WEEKLY' as const,
      categoryIds: ['c1'],
      alertPercent: '٩٠',
    };
    expect(validateBudget(state)).toEqual({});
    expect(toBudgetBody(state)).toEqual({
      name: 'أكل',
      amount: 300_000,
      period: 'WEEKLY',
      categoryIds: ['c1'],
      alertPercent: 90,
    });
  });

  it('toggles categories without mutating the list', () => {
    const ids = ['a'];
    expect(toggleCategory(ids, 'b')).toEqual(['a', 'b']);
    expect(toggleCategory(['a', 'b'], 'a')).toEqual(['b']);
    expect(ids).toEqual(['a']);
  });
});
