import { divRound } from '../../lib/money.js';
import { addLocalMonths, daysBetween, localDate, startOfToday } from '../../lib/period.js';

export const PAYOUT_FREQUENCIES = [
  'MONTHLY',
  'QUARTERLY',
  'SEMI_ANNUAL',
  'ANNUAL',
  'AT_MATURITY',
  'DAILY',
] as const;
export type PayoutFrequency = (typeof PAYOUT_FREQUENCIES)[number];

const PERIOD_MONTHS: Record<PayoutFrequency, number | null> = {
  MONTHLY: 1,
  QUARTERLY: 3,
  SEMI_ANNUAL: 6,
  ANNUAL: 12,
  AT_MATURITY: null,
  DAILY: null,
};

/** Egyptian banks count a 365-day year. */
const DAYS_IN_YEAR = 365n;
const BP = 10_000n;
const MONTHS_IN_YEAR = 12n;

export interface CertificateTerms {
  principal: bigint;
  annualRateBp: number;
  startDate: Date;
  endDate: Date;
  payoutFrequency: PayoutFrequency;
}

export type CertificateStatus = 'PENDING' | 'ACTIVE' | 'MATURED';

/** Simple interest on `principal` for a number of actual days. */
export const interestForDays = (principal: bigint, annualRateBp: number, days: number): bigint =>
  divRound(principal * BigInt(annualRateBp) * BigInt(days), BP * DAYS_IN_YEAR);

/** Every date interest is paid: each full period after the start, then the maturity date. */
export function payoutDates(terms: CertificateTerms): Date[] {
  const months = PERIOD_MONTHS[terms.payoutFrequency];
  if (months === null) return [terms.endDate];
  const anchorDay = localDate(terms.startDate).day;
  const dates: Date[] = [];
  for (let step = 1; ; step += 1) {
    const date = addLocalMonths(terms.startDate, step * months, anchorDay);
    if (date >= terms.endDate) break;
    dates.push(date);
  }
  dates.push(terms.endDate);
  return dates;
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

export function summarizeCertificate(terms: CertificateTerms, now: Date) {
  const today = startOfToday(now);
  const termDays = daysBetween(terms.startDate, terms.endDate);
  const elapsedDays = clamp(daysBetween(terms.startDate, today), 0, termDays);
  const interestAt = (date: Date) =>
    interestForDays(
      terms.principal,
      terms.annualRateBp,
      clamp(daysBetween(terms.startDate, date), 0, termDays),
    );

  const accrued = interestForDays(terms.principal, terms.annualRateBp, elapsedDays);
  const dates = payoutDates(terms);
  const lastPayout = dates.filter((date) => date <= today).at(-1) ?? null;
  const nextPayout = dates.find((date) => date > today) ?? null;
  const paid = lastPayout ? interestAt(lastPayout) : 0n;
  const status: CertificateStatus =
    today >= terms.endDate ? 'MATURED' : today < terms.startDate ? 'PENDING' : 'ACTIVE';

  const months = PERIOD_MONTHS[terms.payoutFrequency];
  const periodic = months !== null;
  return {
    status,
    termDays,
    elapsedDays,
    daysToMaturity: Math.max(0, daysBetween(today, terms.endDate)),
    accrued,
    paid,
    unpaid: accrued - paid,
    totalInterest: interestForDays(terms.principal, terms.annualRateBp, termDays),
    lastPayoutDate: lastPayout,
    nextPayoutDate: nextPayout,
    payoutAmount: periodic
      ? divRound(terms.principal * BigInt(terms.annualRateBp) * BigInt(months), BP * MONTHS_IN_YEAR)
      : null,
    monthlyIncome: periodic
      ? divRound(terms.principal * BigInt(terms.annualRateBp), BP * MONTHS_IN_YEAR)
      : null,
  };
}

export type CertificateSummary = ReturnType<typeof summarizeCertificate>;
