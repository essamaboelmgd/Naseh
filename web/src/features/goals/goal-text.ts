import type { Goal } from '@/lib/api/client';
import { formatAmount, formatCount, formatDayMonth } from '@/lib/format';
import { formatKeyLong } from '@/lib/date-key';

const monthYear = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });
const monthOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long' });
const yearOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { year: 'numeric' });

const parse = (key: string) => new Date(`${key.slice(0, 10)}T12:00:00`);

/** "سبتمبر 2027". */
export const monthYearOf = (key: string) => monthYear.format(parse(key));
export const monthOf = (key: string) => monthOnly.format(parse(key));
export const yearOf = (key: string) => yearOnly.format(parse(key));

/** "5 شهور", "شهر", "شهرين". */
export function monthsLabel(months: number) {
  if (months <= 0) return 'أقل من شهر';
  if (months === 1) return 'شهر';
  if (months === 2) return 'شهرين';
  return `${formatCount(months)} ${months <= 10 ? 'شهور' : 'شهر'}`;
}

/** "هدف واحد", "هدفين", "3 أهداف" or "12 هدف". */
export function goalsLabel(count: number) {
  if (count === 1) return 'هدف واحد';
  if (count === 2) return 'هدفين';
  return `${formatCount(count)} ${count <= 10 ? 'أهداف' : 'هدف'}`;
}

/** Whole months the planned contributions beat the deadline by; null when there is no gap to show. */
export function monthsAhead(goal: Pick<Goal, 'monthsLeft' | 'etaMonths'>): number | null {
  if (goal.monthsLeft === null || goal.etaMonths === null) return null;
  const gap = goal.monthsLeft - goal.etaMonths;
  return gap > 0 ? gap : null;
}

export const deadlineLabel = (goal: Pick<Goal, 'deadline'>) =>
  goal.deadline ? monthYearOf(goal.deadline) : 'من غير ميعاد';

export const deadlineLong = (goal: Pick<Goal, 'deadline'>) =>
  goal.deadline ? formatKeyLong(goal.deadline) : 'من غير ميعاد';

export function etaSentence(goal: Goal) {
  const left = `فاضل ${formatAmount(goal.remainingAmount)}`;
  if (goal.monthlyContribution <= 0 || !goal.etaDate) return left;
  const ahead = monthsAhead(goal);
  const base = `${left} · لو حطيت ${formatAmount(goal.monthlyContribution)} في الشهر هتخلّص في ${monthOf(goal.etaDate)}`;
  return ahead ? `${base}، قبل ميعادك بـ ${monthsLabel(ahead)}` : base;
}

export function contributionCaption(entry: {
  occurredAt: string;
  account: { name: string } | null;
}) {
  const day = formatDayMonth(entry.occurredAt);
  return entry.account ? `من ${entry.account.name} · ${day}` : day;
}
