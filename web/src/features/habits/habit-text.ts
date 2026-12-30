import { formatCount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { countNoun, type NounForms } from '@/lib/plural';
import type { HabitMonth } from './habits-api';

const DAY_NOUN: NounForms = {
  one: () => say('يوم', '1 day'),
  two: () => say('يومين', '2 days'),
  few: () => say('أيام', 'days'),
  many: () => say('يوم', 'days'),
};

export const streakText = (streak: number) =>
  streak === 0
    ? say('لسه مفيش سلسلة', 'No streak yet')
    : `${say('السلسلة:', 'Streak:')} ${countNoun(streak, DAY_NOUN)}`;

export const bestStreakText = (best: number) =>
  best === 0
    ? say('لسه مفيش سلسلة', 'No streak yet')
    : `${say('أطول سلسلة:', 'Best:')} ${countNoun(best, DAY_NOUN)}`;

export const perfectDaysNote = (count: number) =>
  count === 0 ? say('لسه مفيش', 'None yet') : say('عملت فيها كله', 'Everything done');

export function todayText({ done, due }: HabitMonth['todaySummary']) {
  if (due === 0) return say('مفيش عادات مطلوبة النهارده', 'Nothing is due today');
  return say(
    `عملت ${formatCount(done)} من ${formatCount(due)} النهارده`,
    `${formatCount(done)} of ${formatCount(due)} done today`,
  );
}

export function comparisonText({ percent, previousPercent }: HabitMonth['summary']) {
  if (percent === null) return say('لسه مفيش أيام محسوبة', 'No days counted yet');
  if (previousPercent === null)
    return say('مفيش شهر قبله نقارن بيه', 'No earlier month to compare with');
  const difference = percent - previousPercent;
  if (difference === 0) return say('زي الشهر اللي قبله', 'Same as the month before');
  const previous = percentText(previousPercent);
  return difference > 0
    ? say(`أحسن من الشهر اللي قبله، كان ${previous}`, `Up from ${previous} the month before`)
    : say(`أقل من الشهر اللي قبله، كان ${previous}`, `Down from ${previous} the month before`);
}

export const percentText = (percent: number | null) =>
  percent === null ? '–' : `${formatCount(percent)}%`;
