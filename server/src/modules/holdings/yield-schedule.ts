import { divRound } from '../../lib/money.js';
import {
  addLocalDays,
  addLocalMonths,
  daysBetween,
  localDate,
  startOfToday,
} from '../../lib/period.js';
import { interestForDays, type PayoutFrequency } from './certificates.js';

/**
 * Interest rules for anything that earns a fixed annual rate: bank certificates and deposits, and
 * platform products that accrue daily or monthly.
 *
 * - A full monthly, quarterly, semi-annual or annual period earns principal x rate x months / 12.
 * - A short last period, a period paid at maturity and a daily period earn principal x rate x days / 365.
 * - Every division rounds half up to the piastre, once per period, on the balance at the period start.
 * - PAYOUT keeps the balance at the principal, so each period pays the same amount.
 * - COMPOUND adds each period's interest to the balance, so the next period earns on it.
 */

const BP = 10_000n;
const MONTHS_IN_YEAR = 12n;

const PERIOD_MONTHS: Record<Exclude<PayoutFrequency, 'AT_MATURITY' | 'DAILY'>, number> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  SEMI_ANNUAL: 6,
  ANNUAL: 12,
};

export type YieldMode = 'PAYOUT' | 'COMPOUND';

export interface YieldTerms {
  principal: bigint;
  annualRateBp: number;
  startDate: Date;
  endDate: Date | null;
  frequency: PayoutFrequency;
}

export interface YieldPeriod {
  date: Date;
  interest: bigint;
  balanceAfter: bigint;
}

interface PeriodDate {
  date: Date;
  months: number | null;
}

function periodDates(terms: YieldTerms, limit: Date): PeriodDate[] {
  const { startDate, endDate, frequency } = terms;
  const stop = endDate && endDate < limit ? endDate : limit;
  if (frequency === 'DAILY') {
    const dates: PeriodDate[] = [];
    for (let date = addLocalDays(startDate, 1); date <= stop; date = addLocalDays(date, 1)) {
      dates.push({ date, months: null });
    }
    return dates;
  }
  if (frequency === 'AT_MATURITY') {
    return endDate && endDate <= limit ? [{ date: endDate, months: null }] : [];
  }
  const months = PERIOD_MONTHS[frequency];
  const anchorDay = localDate(startDate).day;
  const dates: PeriodDate[] = [];
  for (let step = 1; ; step += 1) {
    const date = addLocalMonths(startDate, step * months, anchorDay);
    if (endDate && date >= endDate) {
      if (endDate <= stop) {
        dates.push({ date: endDate, months: date.getTime() === endDate.getTime() ? months : null });
      }
      break;
    }
    if (date > stop) break;
    dates.push({ date, months });
  }
  return dates;
}

const byMonths = (balance: bigint, annualRateBp: number, months: number) =>
  divRound(balance * BigInt(annualRateBp) * BigInt(months), BP * MONTHS_IN_YEAR);

/** Every period that has fallen due by the end of `upTo`, with its interest and the balance after it. */
export function yieldPeriods(terms: YieldTerms, mode: YieldMode, upTo: Date): YieldPeriod[] {
  const dates = periodDates(terms, startOfToday(upTo));
  const periods: YieldPeriod[] = [];
  let balance = terms.principal;
  let previous = terms.startDate;
  for (const { date, months } of dates) {
    const interest =
      months === null
        ? interestForDays(balance, terms.annualRateBp, daysBetween(previous, date))
        : byMonths(balance, terms.annualRateBp, months);
    if (mode === 'COMPOUND') balance += interest;
    periods.push({ date, interest, balanceAfter: balance });
    previous = date;
  }
  return periods;
}

/** Balance now: everything compounded so far plus the simple interest of the days since the last period. */
export function compoundedValue(terms: YieldTerms, now: Date): bigint {
  const today = startOfToday(now);
  const periods = yieldPeriods(terms, 'COMPOUND', today);
  const last = periods.at(-1);
  const balance = last?.balanceAfter ?? terms.principal;
  const from = last?.date ?? terms.startDate;
  const to = terms.endDate && terms.endDate < today ? terms.endDate : today;
  if (to <= from) return balance;
  return balance + interestForDays(balance, terms.annualRateBp, daysBetween(from, to));
}
