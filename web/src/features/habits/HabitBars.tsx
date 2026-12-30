import { Card } from '@/components/ui/Card';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { HabitProgress } from './habits-api';
import { bestStreakText, percentText } from './habit-text';

export function HabitBars({ habits }: { habits: HabitProgress[] }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="text-h3">{tr('كل عادة الشهر ده')}</h2>
      <ul className="flex flex-col gap-4">
        {habits.map((habit) => (
          <li key={habit.id} className="flex flex-col gap-1.5">
            <p className="flex items-center justify-between gap-3">
              <span className="truncate text-body-strong">{habit.title}</span>
              <span className="tabular text-body-strong" dir="ltr">
                {percentText(habit.percent)}
              </span>
            </p>
            <span aria-hidden className="h-2 rounded-pill bg-bg-soft">
              <span
                className="block h-full rounded-pill bg-brand-500"
                style={{ width: `${habit.percent ?? 0}%` }}
              />
            </span>
            <p className="text-caption text-ink-600">
              {say(`${habit.done} من ${habit.due}`, `${habit.done} of ${habit.due}`)} ·{' '}
              {bestStreakText(habit.bestStreak)}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
