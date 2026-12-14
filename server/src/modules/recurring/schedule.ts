import { addLocalDays, addLocalMonths } from '../../lib/period.js';

export type Frequency = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

const MONTHS_PER_STEP = { MONTHLY: 1, QUARTERLY: 3, YEARLY: 12 } as const;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

/** One step on from a due date. Month-based steps keep `anchorDay` and clamp to the month end. */
export function advance(date: Date, frequency: Frequency, anchorDay: number): Date {
  if (frequency === 'WEEKLY') return addLocalDays(date, 7);
  return addLocalMonths(date, MONTHS_PER_STEP[frequency], anchorDay);
}

export function monthlyEquivalent(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case 'WEEKLY':
      return Math.round((amount * WEEKS_PER_YEAR) / MONTHS_PER_YEAR);
    case 'MONTHLY':
      return amount;
    case 'QUARTERLY':
      return Math.round(amount / 3);
    case 'YEARLY':
      return Math.round(amount / MONTHS_PER_YEAR);
  }
}
