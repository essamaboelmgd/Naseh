import { useTranslation } from '@/lib/i18n/useTranslation';
import { CalendarDays, List, Plus, Repeat, Search } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  useRecurringCalendar,
  useRecurringList,
  useRecurringSuggestions,
} from '@/features/finance/hooks';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor, type Recurring } from '@/lib/api/client';
import { monthEnd, monthStart } from '@/lib/date-key';
import { formatCount } from '@/lib/format';
import { MonthCalendar } from './MonthCalendar';
import { RecurringDialog } from './RecurringDialog';
import { RecurringHero, DayStrip, RecurringRows } from './RecurringPhone';
import { RecurringRow } from './RecurringRow';
import { unpaidCountThisMonth, unpaidThisMonth } from './recurring-totals';
import { RecurringSummary } from './RecurringSummary';
import { SuggestionsCard } from './SuggestionsCard';
import { UpcomingPanel } from './UpcomingPanel';
import { presetFromSuggestion, type RecurringFormState } from './recurring-form';
import { GROUP_LABEL, groupRecurring } from './recurring-labels';

type Tab = 'ALL' | Recurring['kind'];

const TABS: { value: Tab; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'BILL', label: 'فواتير' },
  { value: 'SUBSCRIPTION', label: 'اشتراكات' },
  { value: 'INSTALLMENT', label: 'أقساط' },
];

const UPCOMING_SHOWN = 4;
const PHONE_UPCOMING_SHOWN = 5;

export function RecurringPage() {
  const { t: tr, dates } = useTranslation();
  const now = new Date();
  const recurring = useRecurringList();
  const suggestions = useRecurringSuggestions();
  const calendar = useRecurringCalendar(
    monthStart(now.getFullYear(), now.getMonth()),
    monthEnd(now.getFullYear(), now.getMonth()),
  );
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState<Tab>('ALL');
  const [searched, setSearched] = useState(false);
  const [dialog, setDialog] = useState<{ preset?: Partial<RecurringFormState> } | null>(null);

  if (recurring.isPending) return <PageSpinner />;
  if (recurring.isError) return <PageError message={messageFor(recurring.error)} />;
  const { items, summary } = recurring.data;
  const open = items
    .filter((item) => item.status !== 'FINISHED')
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  const visible = tab === 'ALL' ? items : items.filter((item) => item.kind === tab);
  const month = dates.monthName(now.toISOString());
  const add = () => {
    setDialog({});
  };
  const findForgotten = () => {
    setSearched(true);
    void suggestions.refetch();
  };
  const found = suggestions.data?.items ?? [];

  return (
    <>
      <div>
        <PageHeader
          title={tr('التزاماتك')}
          description={tr('الفواتير والاشتراكات اللي بتتكرر · بتتسجل لوحدها لما تدفع')}
          deskDescription
          className="max-lg:mb-0"
          action={
            desktop && (
              <>
                <Button variant="secondary" icon={<Search />} onClick={findForgotten}>
                  {tr('دوّر على اشتراكات منسية')}
                </Button>
                <Button data-tour="recurring" icon={<Plus />} onClick={add}>
                  {tr('التزام جديد')}
                </Button>
              </>
            )
          }
        />
        {!desktop && (
          <button
            type="button"
            data-tour="recurring"
            aria-label={tr('التزام جديد')}
            onClick={add}
            className="ms-auto mb-4 grid size-10 place-items-center rounded-full bg-ink-900 text-white"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <SuggestionsCard
          items={found}
          onFollow={(suggestion) => {
            setDialog({ preset: presetFromSuggestion(suggestion) });
          }}
        />
        {searched && found.length === 0 && !suggestions.isFetching && (
          <Card className="p-5 text-body text-ink-600">
            {tr('ملقيناش اشتراكات بتتكرر في عملياتك دلوقتي.')}
          </Card>
        )}

        {items.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Repeat className="size-6" />}
              title={tr('لسه مفيش مدفوعات متكررة')}
              body={tr('ضيف فاتورة أو اشتراك أو قسط، وهنفكّرك قبل ميعاده.')}
            />
          </Card>
        ) : (
          <>
            {desktop ? (
              <>
                <RecurringSummary
                  items={items}
                  summary={summary}
                  month={month}
                  unpaid={unpaidThisMonth(calendar.data)}
                  unpaidCount={unpaidCountThisMonth(calendar.data)}
                />
                <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
                  <MonthCalendar />
                  <UpcomingPanel items={open.slice(0, UPCOMING_SHOWN)} />
                </div>
              </>
            ) : (
              <>
                <RecurringHero
                  monthly={summary.monthlyTotal}
                  paid={summary.paidThisMonth}
                  month={month}
                  soon={items.filter((item) => item.status === 'DUE_SOON').length}
                />
                <DayStrip calendar={calendar.data} />
                <RecurringRows items={open.slice(0, PHONE_UPCOMING_SHOWN)} />
              </>
            )}

            <section
              id="all-payments"
              aria-label={tr('كل المدفوعات')}
              className="flex scroll-mt-4 flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-h2">{tr('كل المدفوعات')}</h2>
                <Segmented
                  label={tr('النوع')}
                  value={tab}
                  onChange={setTab}
                  options={TABS.map((option) => ({ ...option, label: tr(option.label) }))}
                />
              </div>
              {visible.length === 0 ? (
                <Card className="p-6 text-body text-ink-600">{tr('مفيش حاجة من النوع ده.')}</Card>
              ) : (
                groupRecurring(visible).map((group) => (
                  <section key={group.key} className="flex flex-col gap-3">
                    <h3 className="flex items-center gap-2 text-h3">
                      {group.key === 'overdue' ? (
                        <CalendarDays className="size-5 text-danger-600" aria-hidden />
                      ) : (
                        <List className="size-5 text-ink-400" aria-hidden />
                      )}
                      {tr(GROUP_LABEL[group.key])}
                      <span className="text-caption text-ink-600">
                        {formatCount(group.items.length)}
                      </span>
                    </h3>
                    <ul className="flex flex-col gap-3">
                      {group.items.map((item) => (
                        <RecurringRow key={item.id} item={item} />
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </section>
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
