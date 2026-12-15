import { CheckSquare, HandCoins, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Field';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { messageFor, type Debt } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { DebtDialog } from './DebtDialog';
import { DebtSummary } from './DebtSummary';
import { groupByPerson } from './debt-labels';
import { useDebts, useSettleDebts, type DebtFilters } from './hooks';
import { PersonGroup } from './PersonGroup';
import { SettleDialog } from './SettleDialog';

type DirectionTab = 'ALL' | Debt['direction'];
type StatusFilter = 'ACTIVE' | 'ALL' | Debt['status'];

const DIRECTION_TABS: { value: DirectionTab; label: string }[] = [
  { value: 'ALL', label: 'الكل' },
  { value: 'LENT', label: 'ليك' },
  { value: 'BORROWED', label: 'عليك' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ACTIVE', label: 'اللي لسه ماتسددش' },
  { value: 'ALL', label: 'كل الحالات' },
  { value: 'OVERDUE', label: 'متأخر' },
  { value: 'PARTIAL', label: 'اتسدد جزء' },
  { value: 'OPEN', label: 'مفتوح' },
  { value: 'SETTLED', label: 'اتسدد' },
];

const AUTO_OPEN_GROUPS = 5;
const isStatus = (value: StatusFilter): value is Debt['status'] =>
  value !== 'ACTIVE' && value !== 'ALL';

export function DebtsPage() {
  const [direction, setDirection] = useState<DirectionTab>('ALL');
  const [status, setStatus] = useState<StatusFilter>('ACTIVE');
  const [adding, setAdding] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [settling, setSettling] = useState(false);
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const settle = useSettleDebts();

  const filters: DebtFilters = {
    ...(direction === 'ALL' ? {} : { direction }),
    ...(isStatus(status) ? { status } : {}),
  };
  const debts = useDebts(filters);

  if (debts.isPending) return <PageSpinner />;
  if (debts.isError) return <ErrorNote message={messageFor(debts.error)} />;
  const { items, summary } = debts.data;
  const visible = status === 'ACTIVE' ? items.filter((debt) => debt.status !== 'SETTLED') : items;
  const groups = groupByPerson(visible);
  const filtered = direction !== 'ALL' || status !== 'ACTIVE';

  const addButton = (
    <Button
      icon={<Plus className="size-5" />}
      onClick={() => {
        setAdding(true);
      }}
    >
      دين جديد
    </Button>
  );

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
    setSettling(false);
    settle.reset();
  };

  const toggleDebt = (debt: Debt) => {
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(debt.id)) next.add(debt.id);
      return next;
    });
  };

  return (
    <>
      <PageHeader
        title="الديون"
        description="اللي ليك واللي عليك، ومين دفع ومين لسه."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/people"
              className="inline-flex h-11 items-center gap-2 rounded-pill border border-line-default bg-bg-surface px-5 text-body-strong hover:bg-bg-soft"
            >
              <Users className="size-5" aria-hidden />
              الناس
            </Link>
            {addButton}
          </div>
        }
      />
      <div className="flex flex-col gap-6">
        <DebtSummary summary={summary} />

        {items.length === 0 && !filtered ? (
          <Card>
            <EmptyState
              icon={<HandCoins className="size-6" />}
              title="لسه مفيش ديون"
              body="سجّل اللي سلّفته لحد أو اللي استلفته، وهنفكّرك بميعاد السداد."
              action={addButton}
            />
          </Card>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Segmented
                label="النوع"
                value={direction}
                onChange={setDirection}
                options={DIRECTION_TABS}
              />
              <div className="flex items-center gap-2">
                <div className="w-52">
                  <Select
                    label="الحالة"
                    value={status}
                    options={STATUS_OPTIONS}
                    onChange={(event) => {
                      setStatus(event.target.value as StatusFilter);
                    }}
                  />
                </div>
                <Button
                  variant={selecting ? 'primary' : 'secondary'}
                  size="sm"
                  className="self-end"
                  icon={<CheckSquare className="size-4" />}
                  onClick={() => {
                    if (selecting) stopSelecting();
                    else setSelecting(true);
                  }}
                >
                  {selecting ? 'خلصت التحديد' : 'حدد'}
                </Button>
              </div>
            </div>

            {groups.length === 0 ? (
              <Card className="p-6 text-body text-ink-600">مفيش ديون بالفلتر ده.</Card>
            ) : (
              <div className="flex flex-col gap-4">
                {groups.map((group) => (
                  <PersonGroup
                    key={group.person.id}
                    group={group}
                    open={toggled.get(group.person.id) ?? groups.length <= AUTO_OPEN_GROUPS}
                    onToggleOpen={() => {
                      const current =
                        toggled.get(group.person.id) ?? groups.length <= AUTO_OPEN_GROUPS;
                      setToggled(new Map(toggled).set(group.person.id, !current));
                    }}
                    selecting={selecting}
                    selected={selected}
                    onToggleDebt={toggleDebt}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {selecting && selected.size > 0 && (
        <div
          role="region"
          aria-label="الديون المحددة"
          className="fixed inset-x-3 bottom-20 z-20 mx-auto flex max-w-xl items-center gap-3 rounded-lg bg-ink-900 px-5 py-3 text-white shadow-float lg:bottom-6"
        >
          <span className="text-body-strong">{formatCount(selected.size)} محدد</span>
          <Button
            variant="brand"
            size="sm"
            className="ms-auto"
            onClick={() => {
              setSettling(true);
            }}
          >
            سدد المحدد
          </Button>
        </div>
      )}

      {adding && (
        <DebtDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
      {settling && (
        <SettleDialog
          title="سدد المحدد"
          body={`هتتسجل سداد كامل لـ ${formatCount(selected.size)} دين.`}
          confirmLabel="سدّد"
          pending={settle.isPending}
          error={settle.error}
          onSubmit={(accountId) => {
            settle.mutate({ ids: [...selected], accountId }, { onSuccess: stopSelecting });
          }}
          onClose={() => {
            setSettling(false);
            settle.reset();
          }}
        />
      )}
    </>
  );
}
