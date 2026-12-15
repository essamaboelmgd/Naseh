import type { PayDebt } from '@/lib/api/client';
import { fromDateKey, isDateKey, todayKey } from '@/lib/date-key';
import { parsePounds, toPoundsText } from '@/lib/format';

export interface PaymentFormState {
  amount: string;
  accountId: string;
  date: string;
  note: string;
}

export type PaymentFormErrors = Partial<Record<'amount' | 'date', string>>;

const NOON = 12;

/** The amount starts at what is left, the way one usually settles. */
export function initialPaymentState(
  remaining: number,
  accountId = '',
  now = new Date(),
): PaymentFormState {
  return { amount: toPoundsText(remaining), accountId, date: todayKey(now), note: '' };
}

export function validatePayment(
  state: PaymentFormState,
  remaining: number,
  now = new Date(),
): PaymentFormErrors {
  const errors: PaymentFormErrors = {};
  const amount = parsePounds(state.amount);
  if (amount === null) errors.amount = 'اكتب مبلغ أكبر من صفر.';
  else if (amount > remaining) errors.amount = 'المبلغ أكبر من اللي فاضل.';
  if (!isDateKey(state.date)) errors.date = 'اختار تاريخ صح.';
  else if (state.date > todayKey(now)) errors.date = 'التاريخ ده لسه مجاش.';
  return errors;
}

/** Today is left to the server's clock; any other day is pinned to noon so no time zone moves it. */
export function toPayBody(state: PaymentFormState, now = new Date()): PayDebt {
  const body: PayDebt = {
    amount: parsePounds(state.amount) ?? 0,
    accountId: state.accountId || null,
    note: state.note.trim() === '' ? null : state.note.trim(),
  };
  if (state.date !== todayKey(now)) {
    const day = fromDateKey(state.date);
    day.setHours(NOON);
    body.occurredAt = day.toISOString();
  }
  return body;
}
