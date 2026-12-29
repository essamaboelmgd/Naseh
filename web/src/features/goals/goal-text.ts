import type { Goal } from '@/lib/api/client';
import { formatAmount, formatCount, formatDayMonth, joinDetails } from '@/lib/format';
import { formatKeyLong } from '@/lib/date-key';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';

const monthYear = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' });
const monthOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long' });
const yearOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { year: 'numeric' });

const parse = (key: string) => new Date(`${key.slice(0, 10)}T12:00:00`);

/** "سبتمبر 2027". */
export const monthYearOf = (key: string, locale: Locale = 'ar') =>
  locale === 'en'
    ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(parse(key))
    : monthYear.format(parse(key));
export const monthOf = (key: string, locale: Locale = 'ar') =>
  locale === 'en'
    ? new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(parse(key))
    : monthOnly.format(parse(key));
export const yearOf = (key: string) => yearOnly.format(parse(key));

/** "5 شهور", "شهر", "شهرين". */
export function monthsLabel(months: number, locale: Locale = 'ar') {
  if (locale === 'en')
    return months <= 0
      ? 'less than a month'
      : `${formatCount(months)} ${months === 1 ? 'month' : 'months'}`;
  if (months <= 0) return say('أقل من شهر', 'less than a month');
  if (months === 1) return say('شهر', '1 month');
  if (months === 2) return say('شهرين', '2 months');
  return say(
    `${formatCount(months)} ${months <= 10 ? 'شهور' : 'شهر'}`,
    `${formatCount(months)} months`,
  );
}

export const monthsLeftLabel = (months: number | null, locale: Locale = 'ar') =>
  months === null ? null : monthsLabel(months, locale);

/** "هدف واحد", "هدفين", "3 أهداف" or "12 هدف". */
export function goalsLabel(count: number, locale: Locale = 'ar') {
  if (locale === 'en') return `${formatCount(count)} ${count === 1 ? 'goal' : 'goals'}`;
  if (count === 1) return say('هدف واحد', '1 goal');
  if (count === 2) return say('هدفين', '2 goals');
  return say(
    `${formatCount(count)} ${count <= 10 ? 'أهداف' : 'هدف'}`,
    `${formatCount(count)} goals`,
  );
}

/** Whole months the planned contributions beat the deadline by; null when there is no gap to show. */
export function monthsAhead(goal: Pick<Goal, 'monthsLeft' | 'etaMonths'>): number | null {
  if (goal.monthsLeft === null || goal.etaMonths === null) return null;
  const gap = goal.monthsLeft - goal.etaMonths;
  return gap > 0 ? gap : null;
}

export const deadlineLabel = (goal: Pick<Goal, 'deadline'>, locale: Locale = 'ar') =>
  goal.deadline
    ? monthYearOf(goal.deadline, locale)
    : locale === 'en'
      ? 'No deadline'
      : 'من غير ميعاد';

export const deadlineLong = (goal: Pick<Goal, 'deadline'>) =>
  goal.deadline ? formatKeyLong(goal.deadline) : 'من غير ميعاد';

export function etaSentence(goal: Goal, locale: Locale = 'ar') {
  if (locale === 'en') {
    const left = `${formatAmount(goal.remainingAmount)} left`;
    if (goal.monthlyContribution <= 0 || !goal.etaDate) return left;
    const ahead = monthsAhead(goal);
    const base = `${left} · At ${formatAmount(goal.monthlyContribution)} per month, you will finish in ${monthOf(goal.etaDate, locale)}`;
    return ahead ? `${base}, ${monthsLabel(ahead, locale)} early` : base;
  }
  const left = say(
    `فاضل ${formatAmount(goal.remainingAmount)}`,
    `${formatAmount(goal.remainingAmount)} left`,
  );
  if (goal.monthlyContribution <= 0 || !goal.etaDate) return left;
  const ahead = monthsAhead(goal);
  const base = say(
    `${left} · لو حطيت ${formatAmount(goal.monthlyContribution)} في الشهر هتخلّص في ${monthOf(goal.etaDate)}`,
    `At ${formatAmount(goal.monthlyContribution)} per month, you will finish in ${monthOf(goal.etaDate)}`,
  );
  return ahead
    ? say(`${base}، قبل ميعادك بـ ${monthsLabel(ahead)}`, `${base}, ${monthsLabel(ahead)} early`)
    : base;
}

export function contributionCaption(entry: {
  occurredAt: string;
  account: { name: string } | null;
}) {
  const day = formatDayMonth(entry.occurredAt);
  return entry.account
    ? joinDetails([say(`من ${entry.account.name}`, `From ${entry.account.name}`), day])
    : day;
}
