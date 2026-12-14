import { describe, expect, it } from 'vitest';
import { initialState, toCreateBody, validate } from './transaction-form';

const now = new Date('2026-12-14T10:00:00Z');

describe('transaction form', () => {
  it('asks for an amount, an account and a category', () => {
    const state = initialState('EXPENSE', '', undefined, now);
    expect(Object.keys(validate(state, false)).sort()).toEqual([
      'accountId',
      'amount',
      'categoryId',
    ]);
  });

  it('turns an Arabic amount into piastres for the API', () => {
    const state = {
      ...initialState('EXPENSE', 'a1', undefined, now),
      amount: '١٨٥',
      categoryId: 'c1',
    };
    expect(validate(state, false)).toEqual({});
    expect(toCreateBody(state, false)).toMatchObject({
      type: 'EXPENSE',
      accountId: 'a1',
      amount: 18_500,
      categoryId: 'c1',
      title: null,
    });
  });

  it('checks transfers between two different accounts, with a rate across currencies', () => {
    const base = { ...initialState('TRANSFER', 'a1', undefined, now), amount: '500' };
    expect(validate({ ...base, toAccountId: 'a1' }, false).toAccountId).toBeDefined();
    expect(validate({ ...base, toAccountId: 'a2' }, true).toAmount).toBeDefined();

    const body = toCreateBody({ ...base, toAccountId: 'a2', toAmount: '10', fee: '0.5' }, true);
    expect(body).toMatchObject({ toAccountId: 'a2', amount: 50_000, toAmount: 1_000, fee: 50 });
    expect(body).not.toHaveProperty('categoryId');
  });
});
