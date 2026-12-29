import type {
  CreateRecurring,
  RecurringSuggestions,
  Recurring,
  UpdateRecurring,
} from '@/lib/api/client';
import { addDays, isDateKey, todayKey } from '@/lib/date-key';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

export interface RecurringFormState {
  kind: Recurring['kind'];
  name: string;
  amount: string;
  accountId: string;
  categoryId: string;
  frequency: Recurring['frequency'];
  nextDueDate: string;
  remindDaysBefore: string;
  totalInstallments: string;
  note: string;
}

export type RecurringFormErrors = Partial<
  Record<'name' | 'amount' | 'nextDueDate' | 'remindDaysBefore' | 'totalInstallments', string>
>;

export const DEFAULT_REMIND_DAYS = 2;
const MAX_REMIND_DAYS = 30;
const MAX_INSTALLMENTS = 600;

export function initialRecurringState(
  item?: Recurring,
  preset: Partial<RecurringFormState> = {},
  now = new Date(),
): RecurringFormState {
  if (item) {
    return {
      kind: item.kind,
      name: item.name,
      amount: toPoundsText(item.amount),
      accountId: item.account?.id ?? '',
      categoryId: item.category?.id ?? '',
      frequency: item.frequency,
      nextDueDate: item.nextDueDate,
      remindDaysBefore: String(item.remindDaysBefore),
      totalInstallments: item.totalInstallments === null ? '' : String(item.totalInstallments),
      note: item.note ?? '',
    };
  }
  return {
    kind: 'BILL',
    name: '',
    amount: '',
    accountId: '',
    categoryId: '',
    frequency: 'MONTHLY',
    nextDueDate: addDays(todayKey(now), 7),
    remindDaysBefore: String(DEFAULT_REMIND_DAYS),
    totalInstallments: '',
    note: '',
    ...preset,
  };
}

const wholeNumber = (text: string) => {
  const normalized = text.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  return /^\d+$/.test(normalized) ? Number(normalized) : null;
};

export function validateRecurring(state: RecurringFormState, paidCount = 0): RecurringFormErrors {
  const errors: RecurringFormErrors = {};
  if (state.name.trim() === '') errors.name = say('اكتب اسم الدفعة.', 'Enter a payment name.');
  if (parsePounds(state.amount) === null) errors.amount = 'اكتب مبلغ أكبر من صفر.';
  if (!isDateKey(state.nextDueDate))
    errors.nextDueDate = say('اختار تاريخ الاستحقاق.', 'Select a due date.');
  const remind = wholeNumber(state.remindDaysBefore);
  if (remind === null || remind > MAX_REMIND_DAYS)
    errors.remindDaysBefore = say('من 0 لـ 30 يوم.', 'Enter 0 to 30 days.');
  if (state.kind === 'INSTALLMENT') {
    const total = wholeNumber(state.totalInstallments);
    if (total === null || total < 1 || total > MAX_INSTALLMENTS) {
      errors.totalInstallments = say('اكتب عدد الأقساط.', 'Enter the number of installments.');
    } else if (total < paidCount) {
      errors.totalInstallments = say(
        'العدد أقل من اللي اتدفع.',
        'The total is less than the number already paid.',
      );
    }
  }
  return errors;
}

const text = (value: string) => (value.trim() === '' ? null : value.trim());

function shared(state: RecurringFormState) {
  return {
    name: state.name.trim(),
    amount: parsePounds(state.amount) ?? 0,
    accountId: state.accountId || null,
    categoryId: state.categoryId || null,
    frequency: state.frequency,
    nextDueDate: state.nextDueDate,
    remindDaysBefore: wholeNumber(state.remindDaysBefore) ?? DEFAULT_REMIND_DAYS,
    note: text(state.note),
  };
}

/** Only installments carry a total; the server rejects it on bills and subscriptions. */
export function toCreateRecurringBody(state: RecurringFormState): CreateRecurring {
  const body: CreateRecurring = { kind: state.kind, ...shared(state) };
  if (state.kind === 'INSTALLMENT') {
    body.totalInstallments = wholeNumber(state.totalInstallments) ?? 1;
  }
  return body;
}

export function toUpdateRecurringBody(state: RecurringFormState): UpdateRecurring {
  const body: UpdateRecurring = shared(state);
  if (state.kind === 'INSTALLMENT') {
    body.totalInstallments = wholeNumber(state.totalInstallments) ?? 1;
  }
  return body;
}

export function presetFromSuggestion(
  suggestion: RecurringSuggestions['items'][number],
): Partial<RecurringFormState> {
  return {
    kind: 'SUBSCRIPTION',
    name: suggestion.name,
    amount: toPoundsText(suggestion.amount),
    accountId: suggestion.accountId,
    categoryId: suggestion.categoryId ?? '',
    frequency: suggestion.frequency,
    nextDueDate: suggestion.nextDueDate,
  };
}
