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
  if (amount === null)
    errors.amount = say('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.');
  else if (amount > remaining)
    errors.amount = say(
      'المبلغ أكبر من اللي فاضل.',
      'The amount is greater than the remaining balance.',
    );
  if (!isDateKey(state.date)) errors.date = say('اختار تاريخ صح.', 'Choose a valid date.');
  else if (state.date > todayKey(now))
    errors.date = say('التاريخ ده لسه مجاش.', 'This date is in the future.');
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
import { say } from '@/lib/i18n/ui-text';
