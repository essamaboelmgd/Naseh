import { addDays, isDateKey } from '@/lib/date-key';

export interface Period {
  from: string;
  to: string;
}

export const PERIOD_PRESETS = {
  '7': 'آخر 7 أيام',
  '30': 'آخر 30 يوم',
  '90': 'آخر 90 يوم',
  month: 'الشهر ده',
  year: 'السنة دي',
} as const;

export type PeriodPreset = keyof typeof PERIOD_PRESETS;
export type PeriodChoice = PeriodPreset | 'custom';

export const DEFAULT_PRESET: PeriodPreset = '30';
export const MAX_PERIOD_DAYS = 366;

const isPreset = (value: string | null): value is PeriodPreset =>
  value !== null && Object.hasOwn(PERIOD_PRESETS, value);

export function presetPeriod(preset: PeriodPreset, today: string): Period {
  if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  if (preset === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: addDays(today, 1 - Number(preset)), to: today };
}

/** The period in the page address; anything the server would refuse falls back to the last 30 days. */
export function periodFrom(
  params: URLSearchParams,
  today: string,
): Period & { choice: PeriodChoice } {
  const preset = params.get('period');
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const custom =
    isDateKey(from) && isDateKey(to) && from <= to && to < addDays(from, MAX_PERIOD_DAYS);
  if (custom) return { from, to, choice: 'custom' };
  const choice = isPreset(preset) ? preset : DEFAULT_PRESET;
  return { ...presetPeriod(choice, today), choice };
}
