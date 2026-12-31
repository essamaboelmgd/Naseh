import { Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { MutationError } from '@/features/finance/MutationError';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { Habit } from './habits-api';
import { useHabitMonth, useToggleDay } from './habits-hooks';
import { lastOpenDay, shiftMonth } from './habit-days';
import { DayStrip } from './DayStrip';
import { DeleteHabitDialog } from './DeleteHabitDialog';
import { EmptyHabits } from './EmptyHabits';
import { HabitBars } from './HabitBars';
import { HabitDialog } from './HabitDialog';
import { HabitList } from './HabitList';
import { MonthBoard } from './MonthBoard';
import { MonthHeat } from './MonthHeat';
import { SummaryCard } from './SummaryCard';

export function HabitsPage() {
  const { t: tr, dir } = useTranslation();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [month, setMonth] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const [editing, setEditing] = useState<{ habit?: Habit } | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const query = useHabitMonth(month);
  const { toggle, error } = useToggleDay();
  const data = query.data;

  if (!data) {
    if (query.isPending) return <PageSpinner />;
    return (
      <div className="flex flex-col items-center gap-3">
        <PageError message={messageFor(query.error)} />
        <Button loading={query.isFetching} onClick={() => void query.refetch()}>
          {tr('حاول تاني')}
        </Button>
        {month && (
          <Button variant="secondary" onClick={() => setMonth(undefined)}>
            {tr('ارجع للشهر الحالي')}
          </Button>
        )}
      </div>
    );
  }

  const selected =
    picked && picked.startsWith(data.month) && picked <= data.today
      ? picked
      : lastOpenDay(data.days, data.today);
  const shift = (by: number) => {
    const next = shiftMonth(month ?? data.month, by);
    if (next > data.today.slice(0, 7)) return;
    setPicked(undefined);
    setMonth(next);
  };

  return (
    <div dir={dir} className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title={tr('العادات')}
        description={tr('علّم اللي عملته النهارده وتابع شهرك')}
        deskDescription
        className="mb-0!"
        action={
          <Button data-tour="habits" icon={<Plus />} onClick={() => setEditing({})}>
            {tr('عادة جديدة')}
          </Button>
        }
      />
      {query.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <ErrorNote message={messageFor(query.error)} />
          <Button variant="secondary" onClick={() => void query.refetch()}>
            {tr('حاول تاني')}
          </Button>
        </div>
      )}
      <MutationError error={error} />

      {data.habits.length === 0 ? (
        <EmptyHabits today={data.today} onAdd={() => setEditing({})} />
      ) : (
        <div
          aria-busy={query.isPlaceholderData}
          className="flex min-w-0 flex-col gap-5 aria-busy:opacity-60"
        >
          <SummaryCard data={data} />
          <DayStrip data={data} selected={selected} onSelect={setPicked} onShift={shift} />
          <HabitList
            habits={data.habits}
            date={selected}
            today={data.today}
            onToggle={toggle}
            onEdit={(habit) => setEditing({ habit })}
            onDelete={setDeleting}
          />
          {desktop ? (
            <MonthBoard data={data} onToggle={toggle} />
          ) : (
            <>
              <MonthHeat data={data} selected={selected} onSelect={setPicked} />
              <HabitBars habits={data.habits} />
            </>
          )}
        </div>
      )}
      {editing && (
        <HabitDialog habit={editing.habit} today={data.today} onClose={() => setEditing(null)} />
      )}
      {deleting && <DeleteHabitDialog habit={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
