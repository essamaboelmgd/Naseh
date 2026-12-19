import { daysWord } from '@/features/recurring/recurring-labels';
import type { Debt, PersonRef } from '@/lib/api/client';
import type { Locale } from '@/lib/i18n/translations';

export type DebtDirection = Debt['direction'];
export type DebtStatus = Debt['status'];

/** «ليك» is money owed to the user; «عليك» is money the user owes. */
export const DIRECTION_LABEL: Record<DebtDirection, string> = {
  LENT: 'ليك',
  BORROWED: 'عليك',
};

export const DIRECTION_HINT: Record<DebtDirection, string> = {
  LENT: 'سلّفت فلوس لحد',
  BORROWED: 'اتسلّفت فلوس من حد',
};

export const STATUS_LABEL: Record<DebtStatus, string> = {
  OPEN: 'مفتوح',
  PARTIAL: 'اتسدد جزء',
  SETTLED: 'اتسدد',
  OVERDUE: 'متأخر',
};

export const STATUS_TONE: Record<DebtStatus, 'neutral' | 'info' | 'brand' | 'danger'> = {
  OPEN: 'neutral',
  PARTIAL: 'info',
  SETTLED: 'brand',
  OVERDUE: 'danger',
};

export const DIRECTION_TONE: Record<DebtDirection, string> = {
  LENT: 'text-brand-600',
  BORROWED: 'text-danger-500',
};

type DueFields = Pick<Debt, 'status' | 'daysUntilDue'>;

/** "من غير ميعاد", "النهارده", "بعد 3 أيام", "متأخر يومين". */
export function debtDueLabel(debt: DueFields, locale: Locale = 'ar') {
  if (locale === 'en') {
    if (debt.status === 'SETTLED') return 'Settled';
    const days = debt.daysUntilDue;
    if (days === null) return 'No due date';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    const label = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'}`;
    return days < 0 ? `${label} overdue` : `Due in ${label}`;
  }
  if (debt.status === 'SETTLED') return 'اتسدد';
  const days = debt.daysUntilDue;
  if (days === null) return 'من غير ميعاد';
  if (days < 0) return `متأخر ${daysWord(-days)}`;
  if (days === 0) return 'ميعاده النهارده';
  if (days === 1) return 'ميعاده بكرة';
  return `بعد ${daysWord(days)}`;
}

export const paidPercent = (debt: Pick<Debt, 'paid' | 'amount'>) =>
  debt.amount === 0 ? 0 : Math.min(100, Math.round((debt.paid / debt.amount) * 100));

/** "سلفة لـ منى" when the money left, "سلفة من منى" when it came in. */
export const defaultDebtTitle = (direction: DebtDirection, personName: string) =>
  `${direction === 'LENT' ? 'سلفة لـ' : 'سلفة من '}${personName.trim()}`.trim();

/** The transaction a debt movement leaves behind, read from the user's side. */
export function debtMovementTitle(
  type: 'DEBT_OUT' | 'DEBT_IN',
  debt: { personName: string; direction: DebtDirection },
) {
  const name = debt.personName;
  if (debt.direction === 'LENT') return type === 'DEBT_OUT' ? `سلفة لـ${name}` : `سداد من ${name}`;
  return type === 'DEBT_IN' ? `سلفة من ${name}` : `سداد لـ${name}`;
}

export interface PersonDebtGroup {
  person: PersonRef;
  debts: Debt[];
  /** Per currency: what is still owed to the user and what the user still owes. */
  totals: { currency: string; lent: number; borrowed: number; net: number }[];
  overdue: boolean;
}

/** One group per person, biggest outstanding amount first. */
export function groupByPerson(debts: readonly Debt[]): PersonDebtGroup[] {
  const groups = new Map<string, PersonDebtGroup>();
  for (const debt of debts) {
    const group = groups.get(debt.person.id) ?? {
      person: debt.person,
      debts: [],
      totals: [],
      overdue: false,
    };
    group.debts.push(debt);
    group.overdue ||= debt.status === 'OVERDUE';
    let total = group.totals.find((entry) => entry.currency === debt.currency);
    if (!total) {
      total = { currency: debt.currency, lent: 0, borrowed: 0, net: 0 };
      group.totals.push(total);
    }
    if (debt.direction === 'LENT') total.lent += debt.remaining;
    else total.borrowed += debt.remaining;
    total.net = total.lent - total.borrowed;
    groups.set(debt.person.id, group);
  }
  const weight = (group: PersonDebtGroup) =>
    Math.max(...group.totals.map((entry) => Math.abs(entry.net) || entry.lent + entry.borrowed));
  return [...groups.values()].sort((a, b) => weight(b) - weight(a));
}
