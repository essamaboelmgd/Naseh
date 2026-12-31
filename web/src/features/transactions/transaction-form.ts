import type { CreateTransaction, Transaction, UpdateTransaction } from '@/lib/api/client';
import { parsePounds, toLocalInput, toPoundsText } from '@/lib/format';
import type { RecordType } from './record-context';

export interface FormState {
  type: RecordType;
  amount: string;
  accountId: string;
  toAccountId: string;
  toAmount: string;
  fee: string;
  categoryId: string | null;
  title: string;
  note: string;
  occurredAt: string;
  excludeFromStats: boolean;
}

export function initialState(
  type: RecordType,
  accountId: string,
  editing: Transaction | undefined,
  now = new Date(),
  preset: {
    toAccountId?: string | undefined;
    amount?: number | undefined;
    title?: string | undefined;
  } = {},
): FormState {
  if (!editing) {
    return {
      type,
      amount: preset.amount ? toPoundsText(preset.amount) : '',
      accountId,
      toAccountId: preset.toAccountId ?? '',
      toAmount: '',
      fee: '',
      categoryId: null,
      title: preset.title ?? '',
      note: '',
      occurredAt: toLocalInput(now.toISOString()),
      excludeFromStats: false,
    };
  }
  return {
    type: editing.type === 'INCOME' || editing.type === 'TRANSFER' ? editing.type : 'EXPENSE',
    amount: toPoundsText(editing.amount),
    accountId: editing.account.id,
    toAccountId: editing.toAccount?.id ?? '',
    toAmount: editing.toAmount === null ? '' : toPoundsText(editing.toAmount),
    fee: editing.fee ? toPoundsText(editing.fee) : '',
    categoryId: editing.category?.id ?? null,
    title: editing.title ?? '',
    note: editing.note ?? '',
    occurredAt: toLocalInput(editing.occurredAt),
    excludeFromStats: editing.excludeFromStats,
  };
}

export type FormErrors = Partial<
  Record<'amount' | 'accountId' | 'toAccountId' | 'categoryId' | 'toAmount' | 'fee', string>
>;

const optionalPounds = (text: string) => (text.trim() === '' ? 0 : parsePounds(text));

/** Checks what the browser can know; the server has the final word on everything else. */
export function validate(state: FormState, needsToAmount: boolean): FormErrors {
  const errors: FormErrors = {};
  if (parsePounds(state.amount) === null) errors.amount = 'اكتب مبلغ أكبر من صفر.';
  if (!state.accountId) errors.accountId = 'اختار الحساب.';
  if (state.type === 'TRANSFER') {
    if (!state.toAccountId) errors.toAccountId = 'اختار الحساب اللي هتحوّل له.';
    else if (state.toAccountId === state.accountId) errors.toAccountId = 'اختار حسابين مختلفين.';
    if (needsToAmount && parsePounds(state.toAmount) === null)
      errors.toAmount = 'اكتب المبلغ اللي وصل بالعملة التانية.';
    if (optionalPounds(state.fee) === null) errors.fee = 'الرسوم لازم تكون رقم.';
  } else if (!state.categoryId) {
    errors.categoryId = 'اختار فئة.';
  }
  return errors;
}

const text = (value: string) => (value.trim() === '' ? null : value.trim());

export function toCreateBody(state: FormState, needsToAmount: boolean): CreateTransaction {
  const base = {
    type: state.type,
    accountId: state.accountId,
    amount: parsePounds(state.amount) ?? 0,
    title: text(state.title),
    note: text(state.note),
    occurredAt: new Date(state.occurredAt).toISOString(),
    excludeFromStats: state.excludeFromStats,
  };
  if (state.type !== 'TRANSFER') return { ...base, categoryId: state.categoryId };
  return {
    ...base,
    toAccountId: state.toAccountId,
    fee: optionalPounds(state.fee) ?? 0,
    toAmount: needsToAmount ? parsePounds(state.toAmount) : null,
  };
}

/** A split bill fixes the amount and account of its expense. */
export const hasFixedMoney = (editing: Transaction | undefined) => editing?.managedBy === 'SPLIT';

/** A refund follows its expense: its amount can be corrected, its account and category cannot. */
export function toUpdateBody(
  state: FormState,
  needsToAmount: boolean,
  editing: Transaction,
): UpdateTransaction {
  const words = {
    title: text(state.title),
    note: text(state.note),
    occurredAt: new Date(state.occurredAt).toISOString(),
  };
  if (editing.type === 'ADJUSTMENT') return words;
  if (editing.type === 'REFUND') return { ...words, amount: parsePounds(state.amount) ?? 0 };
  const created: Partial<CreateTransaction> = toCreateBody(state, needsToAmount);
  delete created.type;
  if (hasFixedMoney(editing)) {
    delete created.amount;
    delete created.accountId;
  }
  return { ...created, ...words };
}
