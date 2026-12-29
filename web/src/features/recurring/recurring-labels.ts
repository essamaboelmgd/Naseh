import type { Recurring } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';

export const KIND_LABEL: Record<Recurring['kind'], string> = {
  BILL: 'فاتورة',
  SUBSCRIPTION: 'اشتراك',
  INSTALLMENT: 'قسط',
};

export const FREQUENCY_LABEL: Record<Recurring['frequency'], string> = {
  WEEKLY: 'كل أسبوع',
  MONTHLY: 'كل شهر',
  QUARTERLY: 'كل 3 شهور',
  YEARLY: 'كل سنة',
};

export const STATUS_LABEL: Record<Recurring['status'], string> = {
  UPCOMING: 'جاي',
  DUE_SOON: 'قرّب',
  OVERDUE: 'متأخر',
  FINISHED: 'خلص',
};

export const STATUS_TONE: Record<Recurring['status'], 'neutral' | 'warning' | 'danger' | 'brand'> =
  {
    UPCOMING: 'neutral',
    DUE_SOON: 'warning',
    OVERDUE: 'danger',
    FINISHED: 'brand',
  };

/** "يوم", "يومين", "3 أيام", "12 يوم". */
export function daysWord(days: number) {
  if (days === 1) return say('يوم', '1 day');
  if (days === 2) return say('يومين', '2 days');
  if (days <= 10) return say(`${formatCount(days)} أيام`, `${formatCount(days)} days`);
  return say(`${formatCount(days)} يوم`, `${formatCount(days)} days`);
}

/** "النهارده", "بكرة", "بعد 3 أيام", "متأخر يومين". */
export function dueLabel(daysUntilDue: number, locale: Locale = 'ar') {
  if (locale === 'en') {
    if (daysUntilDue === 0) return 'Today';
    if (daysUntilDue === 1) return 'Tomorrow';
    const days = Math.abs(daysUntilDue);
    const label = `${formatCount(days)} ${days === 1 ? 'day' : 'days'}`;
    return daysUntilDue < 0 ? `${label} overdue` : `In ${label}`;
  }
  if (daysUntilDue < 0)
    return say(`متأخر ${daysWord(-daysUntilDue)}`, `${daysWord(-daysUntilDue)} overdue`);
  if (daysUntilDue === 0) return say('النهارده', 'Today');
  if (daysUntilDue === 1) return say('بكرة', 'Tomorrow');
  return say(`بعد ${daysWord(daysUntilDue)}`, `In ${daysWord(daysUntilDue)}`);
}

export type DueGroupKey = 'overdue' | 'week' | 'later' | 'finished';

export const GROUP_LABEL: Record<DueGroupKey, string> = {
  overdue: 'متأخر',
  week: 'الأسبوع ده',
  later: 'بعدين',
  finished: 'خلصت',
};

const WEEK_DAYS = 7;

export function dueGroupOf(item: Pick<Recurring, 'status' | 'daysUntilDue'>): DueGroupKey {
  if (item.status === 'FINISHED') return 'finished';
  if (item.daysUntilDue < 0) return 'overdue';
  return item.daysUntilDue < WEEK_DAYS ? 'week' : 'later';
}

export function groupRecurring(items: readonly Recurring[]) {
  const order: DueGroupKey[] = ['overdue', 'week', 'later', 'finished'];
  return order
    .map((key) => ({
      key,
      items: items
        .filter((item) => dueGroupOf(item) === key)
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)),
    }))
    .filter((group) => group.items.length > 0);
}

export const installmentText = (
  installment: NonNullable<Recurring['installment']>,
  total: number,
) =>
  say(
    `${formatCount(installment.paidCount)} من ${formatCount(total)}`,
    `${formatCount(installment.paidCount)} of ${formatCount(total)}`,
  );
