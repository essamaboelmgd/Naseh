import { ListChecks, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { MutationError } from '@/features/finance/MutationError';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useHabitActions } from './habits-hooks';
import { EVERY_DAY } from './habit-form';
import { ICONS, SUGGESTIONS } from './habit-icons';

export function EmptyHabits({ today, onAdd }: { today: string; onAdd: () => void }) {
  const { t: tr } = useTranslation();
  const { create } = useHabitActions();
  return (
    <Card className="flex flex-col gap-4 p-4">
      <EmptyState
        icon={<ListChecks className="size-6" />}
        title={tr('ابدأ أول عادة')}
        body={tr('دوس على اقتراح وهيتضاف على طول، أو اعمل عادتك بنفسك.')}
        action={<Button onClick={onAdd}>{tr('عادة جديدة')}</Button>}
      />
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SUGGESTIONS.map((suggestion) => {
          const Icon = ICONS[suggestion.icon].icon;
          return (
            <li key={suggestion.title}>
              <button
                type="button"
                disabled={create.isPending}
                onClick={() =>
                  create.mutate({
                    title: tr(suggestion.title),
                    icon: suggestion.icon,
                    weekdays: EVERY_DAY,
                    startsOn: today,
                  })
                }
                className="flex min-h-14 w-full items-center gap-3 rounded-field border border-line-default p-3 text-start hover:border-brand-600 hover:bg-brand-50 disabled:opacity-50"
              >
                <Icon className="size-5 shrink-0 text-brand-600" aria-hidden />
                <span className="flex-1 text-body-strong">{tr(suggestion.title)}</span>
                <Plus className="size-4 shrink-0 text-ink-600" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <MutationError error={create.error} />
    </Card>
  );
}
