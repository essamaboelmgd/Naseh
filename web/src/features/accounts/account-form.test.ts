import { describe, expect, it } from 'vitest';
import {
  initialAccountState,
  institutionsFor,
  toAccountBody,
  validateAccount,
} from './account-form';

const catalog = [
  { code: 'cib', name: 'CIB', kind: 'BANK', tone: 'blue', currency: null },
  { code: 'instapay', name: 'InstaPay', kind: 'WALLET', tone: 'violet', currency: null },
] as const;

describe('account form', () => {
  it('needs a name and checks the last four digits', () => {
    const state = { ...initialAccountState(), last4: '12a4' };
    expect(Object.keys(validateAccount(state)).sort()).toEqual(['last4', 'name']);
  });

  it('accepts a negative opening balance for a card that already owes', () => {
    const state = {
      ...initialAccountState(),
      kind: 'CREDIT_CARD' as const,
      name: 'فيزا',
      openingBalance: '-1500',
      creditLimit: '٢٠٠٠٠',
    };
    expect(validateAccount(state)).toEqual({});
    expect(toAccountBody(state)).toMatchObject({
      openingBalance: -150_000,
      creditLimit: 2_000_000,
    });
  });

  it('lists banks for bank accounts and wallets for wallets', () => {
    expect(institutionsFor('BANK', catalog).map((i) => i.code)).toEqual(['cib']);
    expect(institutionsFor('WALLET', catalog).map((i) => i.code)).toEqual(['instapay']);
    expect(institutionsFor('CASH', catalog)).toEqual([]);
  });
});
