import { addLocalMonths, daysBetween, localDate, startOfToday } from '../../lib/period.js';

const AVERAGE_MONTH_DAYS = 30.4375;

export type GoalStatus = 'ON_TRACK' | 'BEHIND' | 'DONE';

export interface ProgressInput {
  target: number;
  saved: number;
  monthlyContribution: number;
  deadline: Date | null;
  now: Date;
}

export interface Progress {
  remaining: number;
  percent: number;
  monthsLeft: number | null;
  monthlyNeeded: number | null;
  shortfall: number | null;
  etaMonths: number | null;
  etaDate: Date | null;
  status: GoalStatus;
}

/** Whole months from today to the end of the deadline day, never negative; the deadline day itself still has one. */
export function monthsUntil(deadline: Date, now: Date): number {
  const days = daysBetween(startOfToday(now), deadline);
  return days < 0 ? 0 : Math.max(1, Math.ceil((days + 1) / AVERAGE_MONTH_DAYS));
}

/**
 * Where a goal stands. With a deadline it needs `monthlyNeeded` per month to arrive on
 * time; with a planned monthly contribution it arrives at `etaDate`. A goal is behind
 * when that date is missing or after the deadline.
 */
export function goalProgress(input: ProgressInput): Progress {
  const { target, saved, monthlyContribution, deadline, now } = input;
  const remaining = Math.max(0, target - saved);
  const percent = Math.min(100, Math.floor((saved * 100) / target));

  if (remaining === 0) {
    return {
      remaining,
      percent: 100,
      monthsLeft: null,
      monthlyNeeded: 0,
      shortfall: 0,
      etaMonths: 0,
      etaDate: null,
      status: 'DONE',
    };
  }

  const monthsLeft = deadline ? monthsUntil(deadline, now) : null;
  const monthlyNeeded = monthsLeft === null ? null : Math.ceil(remaining / Math.max(1, monthsLeft));
  const etaMonths = monthlyContribution > 0 ? Math.ceil(remaining / monthlyContribution) : null;
  const etaDate =
    etaMonths === null ? null : addLocalMonths(startOfToday(now), etaMonths, localDate(now).day);
  const late = deadline !== null && (etaDate === null || etaDate > deadline);
  const overdue = deadline !== null && daysBetween(startOfToday(now), deadline) < 0;

  return {
    remaining,
    percent,
    monthsLeft,
    monthlyNeeded,
    shortfall: monthlyNeeded === null ? null : Math.max(0, monthlyNeeded - monthlyContribution),
    etaMonths,
    etaDate,
    status: late || overdue ? 'BEHIND' : 'ON_TRACK',
  };
}
