import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/lib/api/client';
import { initialState, toCreateBody, toUpdateBody, validate } from './transaction-form';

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

  it('leaves the amount and account out when a split bill fixes them', () => {
    const expense = {
      type: 'EXPENSE',
      amount: 90_00,
      account: { id: 'a1' },
      category: { id: 'c1' },
      title: 'عشا',
      occurredAt: now.toISOString(),
      managedBy: 'SPLIT',
    } as unknown as Transaction;
    const state = { ...initialState('EXPENSE', 'a1', expense, now), title: 'غدا' };
    const body = toUpdateBody(state, false, expense);
    expect(body).toMatchObject({ title: 'غدا', categoryId: 'c1' });
    expect(body).not.toHaveProperty('amount');
    expect(body).not.toHaveProperty('accountId');
    expect(toUpdateBody(state, false, { ...expense, managedBy: 'RECURRING' })).toMatchObject({
      amount: 90_00,
      accountId: 'a1',
    });
  });

  it('sends the corrected amount of a refund and nothing its expense decides', () => {
    const refund = {
      type: 'REFUND',
      amount: 40_00,
      account: { id: 'a1' },
      category: { id: 'c1' },
      title: 'عشا',
      occurredAt: now.toISOString(),
    } as unknown as Transaction;
    const state = { ...initialState('EXPENSE', 'a1', refund, now), amount: '30' };
    expect(toUpdateBody(state, false, refund)).toEqual({
      title: 'عشا',
      note: null,
      occurredAt: now.toISOString(),
      amount: 30_00,
    });
    expect(toUpdateBody(state, false, { ...refund, type: 'ADJUSTMENT' })).not.toHaveProperty(
      'amount',
    );
  });
});
