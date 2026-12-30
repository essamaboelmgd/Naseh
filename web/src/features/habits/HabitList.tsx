import { ArrowUpDown, Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { MutationError } from '@/features/finance/MutationError';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { fromDateKey } from '@/lib/date-key';
import type { HabitProgress } from './habits-api';
import { useHabitOrder, type Toggle } from './habits-hooks';
import { weekdayOf } from './habit-days';
import { HabitRow, OrderRow } from './HabitRow';

interface Props {
  habits: HabitProgress[];
  date: string | undefined;
  today: string;
  onToggle: (change: Toggle) => void;
  onEdit: (habit: HabitProgress) => void;
  onDelete: (habit: HabitProgress) => void;
}

export function HabitList({ habits, date, today, onToggle, onEdit, onDelete }: Props) {
  const { t: tr, dates } = useTranslation();
  const [ordering, setOrdering] = useState(false);
  const order = useHabitOrder();

  const scheduled = (habit: HabitProgress) =>
    date !== undefined &&
    (habit.weekdays.includes(weekdayOf(date)) || habit.checkedDays.includes(date));
  const shown = date ? habits.filter((habit) => date >= habit.startsOn) : [];
  const sorted = [...shown.filter(scheduled), ...shown.filter((habit) => !scheduled(habit))];

  const move = (index: number, by: -1 | 1) => {
    const ids = habits.map((habit) => habit.id);
    const [id] = ids.splice(index, 1);
    if (id === undefined) return;
    ids.splice(index + by, 0, id);
    order.mutate(ids);
  };

  const title = ordering
    ? tr('رتّب العادات')
    : date === today
      ? tr('عادات النهارده')
      : date
        ? dates.weekday(fromDateKey(date).toISOString())
        : tr('مفيش أيام في الشهر ده');

  return (
    <Card className="overflow-hidden">
      <div className="p-4 pb-2">
        <CardHeader
          title={title}
          action={
            <Button
              variant="soft"
              size="sm"
              className="max-sm:h-11"
              icon={ordering ? <Check /> : <ArrowUpDown />}
              onClick={() => setOrdering((value) => !value)}
            >
              {ordering ? tr('خلصت') : tr('ترتيب')}
            </Button>
          }
        />
      </div>
      <div className="px-4">
        <MutationError error={order.error} />
      </div>
      <ul className="flex flex-col divide-y divide-line-default">
        {ordering
          ? habits.map((habit, index) => (
              <OrderRow
                key={habit.id}
                habit={habit}
                first={index === 0}
                last={index === habits.length - 1}
                onMove={(by) => move(index, by)}
              />
            ))
          : date &&
            sorted.map((habit) => {
              const checked = habit.checkedDays.includes(date);
              return (
                <HabitRow
                  key={habit.id}
                  habit={habit}
                  checked={checked}
                  note={
                    scheduled(habit) ? undefined : say('مش مطلوبة اليوم ده', 'not due this day')
                  }
                  onToggle={() => onToggle({ id: habit.id, date, done: !checked })}
                  onEdit={() => onEdit(habit)}
                  onDelete={() => onDelete(habit)}
                />
              );
            })}
      </ul>
      {!ordering && sorted.length === 0 && (
        <p className="p-4 text-caption text-ink-600">{tr('مفيش عادات في اليوم ده.')}</p>
      )}
    </Card>
  );
}
