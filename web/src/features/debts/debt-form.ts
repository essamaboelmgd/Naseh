import type { CreateDebt, Debt, UpdateDebt } from '@/lib/api/client';
import { isDateKey, toDateKey } from '@/lib/date-key';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { defaultDebtTitle, type DebtDirection } from './debt-labels';

export interface DebtFormState {
  /** Set when an existing person is picked; null while a new name is being typed. */
  personId: string | null;
  personName: string;
  direction: DebtDirection;
  amount: string;
  accountId: string;
  title: string;
  dueDate: string;
  groupName: string;
  note: string;
  includeInNetWorth: boolean;
}

export const MIN_NAME_LENGTH = 2;

export type DebtFormErrors = Partial<Record<'person' | 'amount' | 'dueDate', string>>;

export function initialDebtState(
  debt?: Debt,
  preset: Partial<Pick<DebtFormState, 'personId' | 'personName' | 'direction'>> = {},
): DebtFormState {
  if (debt) {
    return {
      personId: debt.person.id,
      personName: debt.person.name,
      direction: debt.direction,
      amount: toPoundsText(debt.amount),
      accountId: debt.account?.id ?? '',
      title: debt.title,
      dueDate: debt.dueAt ? toDateKey(new Date(debt.dueAt)) : '',
      groupName: debt.groupName ?? '',
      note: debt.note ?? '',
      includeInNetWorth: debt.includeInNetWorth,
    };
  }
  return {
    personId: null,
    personName: '',
    direction: 'LENT',
    amount: '',
    accountId: '',
    title: '',
    dueDate: '',
    groupName: '',
    note: '',
    includeInNetWorth: true,
    ...preset,
  };
}

export function validateDebt(state: DebtFormState, editing = false): DebtFormErrors {
  const errors: DebtFormErrors = {};
  if (!editing && state.personId === null) {
    const length = state.personName.trim().length;
    if (length === 0)
      errors.person = say('اختار الشخص أو اكتب اسمه.', 'Select a person or enter a name.');
    else if (length < MIN_NAME_LENGTH)
      errors.person = say(
        'الاسم لازم يكون حرفين على الأقل.',
        'Name must be at least 2 characters.',
      );
  }
  if (parsePounds(state.amount) === null) errors.amount = 'اكتب مبلغ أكبر من صفر.';
  if (state.dueDate !== '' && !isDateKey(state.dueDate))
    errors.dueDate = say('اختار تاريخ صح.', 'Select a valid date.');
  return errors;
}

const text = (value: string) => (value.trim() === '' ? null : value.trim());

/** A blank title falls back to «سلفة لـ/من <name>» so the list always reads well. */
export function toCreateDebtBody(state: DebtFormState, personId: string): CreateDebt {
  const body: CreateDebt = {
    personId,
    direction: state.direction,
    amount: parsePounds(state.amount) ?? 0,
    title: text(state.title) ?? defaultDebtTitle(state.direction, state.personName),
    note: text(state.note),
    dueAt: state.dueDate || null,
    groupName: text(state.groupName),
    includeInNetWorth: state.includeInNetWorth,
  };
  if (state.accountId) body.accountId = state.accountId;
  return body;
}

export function toUpdateDebtBody(state: DebtFormState): UpdateDebt {
  return {
    title: text(state.title) ?? defaultDebtTitle(state.direction, state.personName),
    note: text(state.note),
    dueAt: state.dueDate || null,
    groupName: text(state.groupName),
    includeInNetWorth: state.includeInNetWorth,
    amount: parsePounds(state.amount) ?? 0,
  };
}

/** Looks a typed name up among the people so retyping an existing name does not duplicate them. */
export function findPersonByName<T extends { id: string; name: string; aliases: string[] }>(
  people: readonly T[],
  name: string,
): T | undefined {
  const wanted = name.trim().toLowerCase();
  if (wanted === '') return undefined;
  return people.find(
    (person) =>
      person.name.trim().toLowerCase() === wanted ||
      person.aliases.some((alias) => alias.trim().toLowerCase() === wanted),
  );
}

export const matchingPeople = <T extends { name: string; aliases: string[] }>(
  people: readonly T[],
  query: string,
): T[] => {
  const wanted = query.trim().toLowerCase();
  if (wanted === '') return [...people];
  return people.filter(
    (person) =>
      person.name.toLowerCase().includes(wanted) ||
      person.aliases.some((alias) => alias.toLowerCase().includes(wanted)),
  );
};
