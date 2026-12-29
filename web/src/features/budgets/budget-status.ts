import type { Budget } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';

export const STATUS_BAR: Record<Budget['status'], string> = {
  ON_TRACK: 'bg-brand-500',
  NEAR: 'bg-warning-500',
  OVER: 'bg-danger-500',
};

export const STATUS_BADGE: Record<Budget['status'], 'brand' | 'warning' | 'danger'> = {
  ON_TRACK: 'brand',
  NEAR: 'warning',
  OVER: 'danger',
};

export const STATUS_LABEL: Record<Budget['status'], string> = {
  ON_TRACK: 'ماشي كويس',
  NEAR: 'قربت تخلص',
  OVER: 'عديت الحد',
};

export const PERIOD_LABEL: Record<Budget['period'], string> = {
  WEEKLY: 'أسبوعي',
  MONTHLY: 'شهري',
};

export function daysLeftLabel(days: number, locale: Locale = 'ar') {
  if (locale === 'en') return days <= 1 ? 'Last day' : `${formatCount(days)} days left`;
  if (days <= 1) return 'آخر يوم';
  if (days === 2) return say('فاضل يومين', '2 days left');
  if (days <= 10) return say(`فاضل ${formatCount(days)} أيام`, `${formatCount(days)} days left`);
  return say(`فاضل ${formatCount(days)} يوم`, `${formatCount(days)} days left`);
}

/** The badge on a budget tile: a word while on track, the share used when close, «عدّى» when over. */
export function tileBadge(budget: Pick<Budget, 'status' | 'percent'>) {
  if (budget.status === 'OVER') return 'عدّى';
  if (budget.status === 'NEAR') return `${formatCount(budget.percent)}%`;
  return 'تمام';
}

/** «11 يوم فاضلين», the chip over the phone hero. */
export function daysRemainingLabel(days: number, locale: Locale = 'ar') {
  if (locale === 'en') return days <= 1 ? 'Last day' : `${formatCount(days)} days left`;
  if (days <= 1) return 'آخر يوم';
  if (days === 2) return say('يومين فاضلين', '2 days left');
  return say(
    `${formatCount(days)} ${days <= 10 ? 'أيام' : 'يوم'} فاضلين`,
    `${formatCount(days)} days left`,
  );
}
