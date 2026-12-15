import { CalendarDays, List, Plus, Repeat } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { useRecurringList, useRecurringSuggestions } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { messageFor, type Recurring } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { CalendarView } from './CalendarView';
import { RecurringDialog } from './RecurringDialog';
import { RecurringRow } from './RecurringRow';
import { presetFromSuggestion, type RecurringFormState } from './recurring-form';
import { GROUP_LABEL, groupRecurring } from './recurring-labels';
import { SuggestionsCard } from './SuggestionsCard';

type Tab = 'ALL' | Recurring['kind'];
type View = 'list' | 'calendar';

const TABS: { value: Tab; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'BILL', label: 'فواتير' },
  { value: 'SUBSCRIPTION', label: 'اشتراكات' },
  { value: 'INSTALLMENT', label: 'أقساط' },
];

const VIEWS: { value: View; label: string }[] = [
  { value: 'list', label: 'قايمة' },
  { value: 'calendar', label: 'تقويم' },
];

export function RecurringPage() {
  const recurring = useRecurringList();
  const suggestions = useRecurringSuggestions();
  const [tab, setTab] = useState<Tab>('ALL');
  const [view, setView] = useState<View>('list');
  const [dialog, setDialog] = useState<{ preset?: Partial<RecurringFormState> } | null>(null);

  if (recurring.isPending) return <PageSpinner />;
  if (recurring.isError) return <ErrorNote message={messageFor(recurring.error)} />;
  const { items, summary } = recurring.data;
  const visible = tab === 'ALL' ? items : items.filter((item) => item.kind === tab);
  const addButton = (
    <Button
      icon={<Plus className="size-5" />}
      onClick={() => {
        setDialog({});
      }}
    >
      دفعة جديدة
    </Button>
  );

  return (
    <>
      <PageHeader
        title="المدفوعات المتكررة"
        description="الفواتير والاشتراكات والأقساط، وإمتى ميعاد كل واحدة."
        action={items.length > 0 ? addButton : undefined}
      />
      <div className="flex flex-col gap-6">
        <SuggestionsCard
          items={suggestions.data?.items ?? []}
          onFollow={(suggestion) => {
            setDialog({ preset: presetFromSuggestion(suggestion) });
          }}
        />

        {items.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Repeat className="size-6" />}
              title="لسه مفيش مدفوعات متكررة"
              body="ضيف فاتورة أو اشتراك أو قسط، وهنفكّرك قبل ميعاده."
              action={addButton}
            />
          </Card>
        ) : (
          <>
            <Card className="grid grid-cols-3 gap-4 p-5">
              <Stat label="الشهر ده تقريباً">
                <Money value={summary.monthlyTotal} size="m" />
              </Stat>
              <Stat label="متأخر">
                <span
                  className={`text-number-m tabular ${summary.overdueCount > 0 ? 'text-danger-500' : ''}`}
                >
                  {formatCount(summary.overdueCount)}
                </span>
              </Stat>
              <Stat label="الأسبوع ده">
                <span className="text-number-m tabular">{formatCount(summary.dueThisWeek)}</span>
              </Stat>
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Segmented label="النوع" value={tab} onChange={setTab} options={TABS} />
              <Segmented label="طريقة العرض" value={view} onChange={setView} options={VIEWS} />
            </div>

            {view === 'calendar' ? (
              <CalendarView />
            ) : visible.length === 0 ? (
              <Card className="p-6 text-body text-ink-600">مفيش حاجة من النوع ده.</Card>
            ) : (
              groupRecurring(visible).map((group) => (
                <section key={group.key} className="flex flex-col gap-3">
                  <h2 className="flex items-center gap-2 text-h3">
                    {group.key === 'overdue' ? (
                      <CalendarDays className="size-5 text-danger-500" aria-hidden />
                    ) : (
                      <List className="size-5 text-ink-400" aria-hidden />
                    )}
                    {GROUP_LABEL[group.key]}
                    <span className="text-caption text-ink-600">
                      {formatCount(group.items.length)}
                    </span>
                  </h2>
                  <ul className="flex flex-col gap-3">
                    {group.items.map((item) => (
                      <RecurringRow key={item.id} item={item} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        )}
      </div>
      {dialog && (
        <RecurringDialog
          {...(dialog.preset ? { preset: dialog.preset } : {})}
          onClose={() => {
            setDialog(null);
          }}
        />
      )}
    </>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-caption text-ink-600">{label}</span>
      {children}
    </div>
  );
}
