import type { Account } from '../../generated/prisma/client.js';
import { toNumber } from '../../lib/money.js';
import {
  dateKey,
  daysBetween,
  localDate,
  startOfLocalDay,
  startOfToday,
} from '../../lib/period.js';

export const DEFAULT_MIN_PAYMENT_PERCENT = 5;
/** The bank-style floor: 100 EGP, or the whole balance when it is smaller. */
const MIN_PAYMENT_FLOOR = 10_000;

/** The first `day` of a month that is on or after `from` (or strictly after it). */
function nextOccurrence(from: Date, day: number, strictlyAfter: boolean): Date {
  const { year, month } = localDate(from);
  const thisMonth = startOfLocalDay(year, month, day);
  const stillAhead = strictlyAfter ? thisMonth > from : thisMonth >= from;
  return stillAhead ? thisMonth : startOfLocalDay(year, month + 1, day);
}

export function minimumPayment(owed: number, percent: number): number {
  if (owed <= 0) return 0;
  return Math.max(Math.min(owed, MIN_PAYMENT_FLOOR), Math.ceil((owed * percent) / 100));
}

type CardAccount = Pick<Account, 'creditLimit' | 'statementDay' | 'dueDay' | 'minPaymentPercent'>;

export function summarizeCard(account: CardAccount, balance: bigint, now = new Date()) {
  const today = startOfToday(now);
  const owed = Math.max(0, -toNumber(balance));
  const limit = account.creditLimit === null ? null : toNumber(account.creditLimit);

  const statement =
    account.statementDay === null ? null : nextOccurrence(today, account.statementDay, false);
  const due =
    account.dueDay === null
      ? null
      : nextOccurrence(statement ?? today, account.dueDay, statement !== null);

  return {
    owed,
    creditLimit: limit,
    available: limit === null ? null : limit - owed,
    utilizationPercent: limit === null || limit === 0 ? null : Math.round((owed * 100) / limit),
    statementDate: statement ? dateKey(statement) : null,
    dueDate: due ? dateKey(due) : null,
    daysUntilDue: due ? daysBetween(today, due) : null,
    minimumPayment: minimumPayment(owed, account.minPaymentPercent ?? DEFAULT_MIN_PAYMENT_PERCENT),
  };
}
