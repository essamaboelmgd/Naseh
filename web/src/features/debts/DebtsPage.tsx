import { useTranslation } from '@/lib/i18n/useTranslation';
import { HandCoins, Plus, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchField } from '@/components/ui/SearchField';
import { PageSpinner } from '@/components/ui/Spinner';
import { AdvisorSoon } from '@/features/home/SoonCards';
import { useDebounced } from '@/hooks/useDebounced';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { DebtDialog } from './DebtDialog';
import { DebtTotals, PeopleLinks, PeopleList } from './PeopleColumn';
import { avatarSlots } from './avatar-slots';
import { PersonPanel } from './PersonPanel';
import { useDebts, usePeople } from './hooks';
import {
  FILTERS,
  latestDebtByPerson,
  matchesFilter,
  sortPeople,
  type PeopleFilter,
} from './people-summary';

export function DebtsPage() {
  const { t: tr } = useTranslation();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<PeopleFilter>('ALL');
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const people = usePeople(q);
  const debts = useDebts({});

  if (people.isPending || debts.isPending) return <PageSpinner />;
  if (people.isError) return <PageError message={messageFor(people.error)} />;
  if (debts.isError) return <PageError message={messageFor(debts.error)} />;
  const everyone = people.data.people;
  const { items, summary } = debts.data;
  const sorted = sortPeople(
    everyone.filter((person) => matchesFilter(person, filter)),
    latestDebtByPerson(items),
  );
  const wanted = params.get('p');
  const selected = sorted.find((person) => person.id === wanted) ?? sorted[0] ?? null;
  const empty = everyone.length === 0 && items.length === 0 && !q;
  const add = () => {
    setAdding(true);
  };

  return (
    <>
      <div>
        <PageHeader
          title={tr('الديون والسلف')}
          description={tr('سلف، جمعيات، وحسابات مع صحابك')}
          deskDescription
          className="max-lg:mb-3.5"
          action={
            desktop && (
              <>
                <Link to="/splits/new" className={buttonClass({ variant: 'secondary' })}>
                  <Users className="size-[18px]" aria-hidden />
                  {tr('قسّم فاتورة')}
                </Link>
                <Button data-tour="debts" icon={<Plus />} onClick={add}>
                  {tr('سلفة أو دين جديد')}
                </Button>
              </>
            )
          }
        />
        {!desktop && (
          <div className="mb-4 flex justify-end gap-2.5">
            <button
              type="button"
              aria-label={tr('دوّر على حد')}
              aria-pressed={searching}
              onClick={() => {
                setSearching((open) => !open);
              }}
              className="grid size-10 place-items-center rounded-full border border-line-default bg-bg-surface"
            >
              <Search className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              data-tour="debts"
              aria-label={tr('دين جديد')}
              onClick={add}
              className="grid size-10 place-items-center rounded-full bg-ink-900 text-white"
            >
              <Plus className="size-5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {empty ? (
        <Card>
          <EmptyState
            icon={<HandCoins className="size-6" />}
            title={tr('لسه مفيش ديون')}
            body={tr('سجّل اللي سلّفته لحد أو اللي استلفته، وهنفكّرك بميعاد السداد.')}
            action={
              <Button icon={<Plus />} onClick={add}>
                {tr('دين جديد')}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:gap-5">
          <div className="flex min-w-0 flex-col gap-3.5 lg:w-[440px] lg:shrink-0">
            <DebtTotals summary={summary} people={everyone} />
            {!desktop && (
              <>
                {searching && (
                  <SearchField label={tr('دوّر على حد')} value={search} onChange={setSearch} />
                )}
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tr('النوع')}>
                  {FILTERS.map((option) => (
                    <Chip
                      key={option.value}
                      role="radio"
                      aria-checked={filter === option.value}
                      selected={filter === option.value}
                      onClick={() => {
                        setFilter(option.value);
                      }}
                    >
                      {tr(option.label)}
                    </Chip>
                  ))}
                </div>
              </>
            )}
            {sorted.length === 0 ? (
              <Card className="p-6 text-body text-ink-600">{tr('مفيش حد بالفلتر ده.')}</Card>
            ) : desktop ? (
              <PeopleList
                people={sorted}
                debts={items}
                selectedId={selected?.id ?? null}
                onSelect={(id) => {
                  setParams({ p: id }, { replace: true });
                }}
              />
            ) : (
              <PeopleLinks people={sorted} debts={items} />
            )}
            {!desktop && <AdvisorSoon />}
          </div>
          {desktop && selected && (
            <PersonPanel
              key={selected.id}
              person={selected}
              slot={avatarSlots(everyone).get(selected.id) ?? 0}
            />
          )}
        </div>
      )}

      {adding && (
        <DebtDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
