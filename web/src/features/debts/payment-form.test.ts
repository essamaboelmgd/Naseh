import { describe, expect, it } from 'vitest';
import { initialPaymentState, toPayBody, validatePayment } from './payment-form';

const now = new Date(2026, 11, 14, 10);

describe('payment form', () => {
  it('starts at what is left, today, with no account', () => {
    expect(initialPaymentState(30_000, '', now)).toEqual({
      amount: '300',
      accountId: '',
      date: '2026-12-14',
      note: '',
    });
  });

  it('accepts up to the remaining amount and no more', () => {
    const state = initialPaymentState(30_000, '', now);
    expect(validatePayment(state, 30_000, now)).toEqual({});
    expect(validatePayment({ ...state, amount: '٣٠٠٫٠١' }, 30_000, now).amount).toBe(
      'المبلغ أكبر من اللي فاضل.',
    );
    expect(validatePayment({ ...state, amount: '' }, 30_000, now).amount).toBeDefined();
  });

  it('rejects a date that has not come yet', () => {
    const state = { ...initialPaymentState(100, '', now), date: '2026-12-15' };
    expect(validatePayment(state, 100, now).date).toBe('التاريخ ده لسه مجاش.');
    expect(validatePayment({ ...state, date: '2026-12-13' }, 100, now)).toEqual({});
  });

  it('leaves today to the server and pins another day to noon', () => {
    const today = { ...initialPaymentState(20_000, 'a1', now), note: ' قسط ' };
    expect(toPayBody(today, now)).toEqual({ amount: 20_000, accountId: 'a1', note: 'قسط' });
    const earlier = toPayBody({ ...today, date: '2026-12-01', accountId: '' }, now);
    expect(earlier.accountId).toBeNull();
    expect(new Date(earlier.occurredAt ?? '').getHours()).toBe(12);
  });
});
