import { describe, expect, it } from 'vitest';
import {
  initialRecurringState,
  presetFromSuggestion,
  toCreateRecurringBody,
  toUpdateRecurringBody,
  validateRecurring,
} from './recurring-form';

const now = new Date(2026, 11, 14, 10);

describe('recurring form', () => {
  it('starts a week from today and asks for a name and amount', () => {
    const state = initialRecurringState(undefined, {}, now);
    expect(state.nextDueDate).toBe('2026-12-21');
    expect(Object.keys(validateRecurring(state)).sort()).toEqual(['amount', 'name']);
  });

  it('needs a total for installments and not below what is already paid', () => {
    const base = {
      ...initialRecurringState(undefined, {}, now),
      kind: 'INSTALLMENT' as const,
      name: 'ثلاجة',
      amount: '1500',
    };
    expect(validateRecurring(base).totalInstallments).toBeDefined();
    expect(validateRecurring({ ...base, totalInstallments: '3' }, 5).totalInstallments).toBe(
      'العدد أقل من اللي اتدفع.',
    );
    expect(validateRecurring({ ...base, totalInstallments: '٣' })).toEqual({});
  });

  it('sends the installment total only for installments', () => {
    const bill = {
      ...initialRecurringState(undefined, {}, now),
      name: 'كهربا',
      amount: '٣٥٠',
      totalInstallments: '5',
    };
    expect(toCreateRecurringBody(bill)).not.toHaveProperty('totalInstallments');
    expect(toCreateRecurringBody(bill)).toMatchObject({
      kind: 'BILL',
      amount: 35_000,
      accountId: null,
      remindDaysBefore: 2,
    });
    const plan = { ...bill, kind: 'INSTALLMENT' as const, totalInstallments: '3' };
    expect(toCreateRecurringBody(plan).totalInstallments).toBe(3);
    expect(toUpdateRecurringBody(plan)).not.toHaveProperty('kind');
    expect(toUpdateRecurringBody(bill)).not.toHaveProperty('totalInstallments');
  });

  it('rejects a due date that does not exist', () => {
    const state = { ...initialRecurringState(undefined, {}, now), nextDueDate: '2026-02-30' };
    expect(validateRecurring(state).nextDueDate).toBeDefined();
  });

  it('pre-fills the form from a detected subscription', () => {
    const preset = presetFromSuggestion({
      name: 'نتفليکس',
      amount: 25_000,
      currency: 'EGP',
      frequency: 'MONTHLY',
      accountId: 'a1',
      categoryId: null,
      lastPaidAt: '2026-12-01T00:00:00Z',
      nextDueDate: '2027-01-01',
      occurrences: 3,
    });
    const state = initialRecurringState(undefined, preset, now);
    expect(state).toMatchObject({ kind: 'SUBSCRIPTION', amount: '250', accountId: 'a1' });
    expect(validateRecurring(state)).toEqual({});
  });
});
