import type { NetWorth } from '@/lib/api/client';
import { formatBp } from '@/lib/format';
import { formatSigned } from '@/features/finance/labels';
import type { NetWorthRange } from '@/features/holdings/hooks';
import { translate, type Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';

export const RANGES: readonly { value: NetWorthRange; label: string; phrase: string }[] = [
  { value: '1m', label: 'شهر', phrase: 'في شهر' },
  { value: '3m', label: '3 شهور', phrase: 'في 3 شهور' },
  { value: '6m', label: '6 شهور', phrase: 'في 6 شهور' },
  { value: '1y', label: 'سنة', phrase: 'في سنة' },
  { value: 'all', label: 'الكل', phrase: 'من أول يوم' },
];

/** "+ 9,800 في 3 شهور · 5.5%", or a line saying there is nothing to compare yet. */
export function changeSentence(
  change: NetWorth['change'],
  range: NetWorthRange,
  locale: Locale = 'ar',
) {
  if (!change) return say('أول يوم بنسجّل فيه ثروتك', 'First day tracking your net worth');
  const phrase = RANGES.find((item) => item.value === range)?.phrase ?? '';
  const base = `${formatSigned(change.amount)} ${translate(locale, phrase)}`;
  return change.bp === null ? base : `${base} · ${formatBp(Math.abs(change.bp))}`;
}
