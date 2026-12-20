import { describe, expect, it } from 'vitest';
import { ACCOUNT_CHOICES, draftError, EMPTY_DRAFT, toNewAccount } from './onboarding-accounts';

describe('onboarding balances', () => {
  const cash = ACCOUNT_CHOICES.find((choice) => choice.key === 'cash')!;

  it('requires an explicit balance for selected accounts', () => {
    expect(draftError(cash, { ...EMPTY_DRAFT, selected: true })).toBe('اكتب الرصيد، حتى لو صفر.');
    const zero = { ...EMPTY_DRAFT, selected: true, balance: '0' };
    expect(draftError(cash, zero)).toBeNull();
    expect(toNewAccount(cash, zero, 'EGP').openingBalance).toBe(0);
  });
});
