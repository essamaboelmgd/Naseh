import { useTranslation } from '@/lib/i18n/useTranslation';
import {
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  Ellipsis,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Menu } from '@/components/layout/Menu';
import { DetailShell } from '@/components/layout/DetailShell';
import { PageError } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { correctionError } from '@/features/finance/correction-error';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { currencyLabel } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { cn } from '@/lib/cn';
import { messageFor, type Goal, type GoalContribution } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { ContributionDialog, type ContributionType } from './ContributionDialog';
import { GoalBar } from './GoalBar';
import { GoalDialog } from './GoalDialog';
import { contributionCaption, monthOf, monthYearOf, monthsLeftLabel } from './goal-text';
import { STATUS_BADGE_TONE, STATUS_LABEL } from './goal-visuals';
import { useDeleteContribution, useDeleteGoal, useGoal, useUpdateGoal } from './hooks';

function GoalHero({ goal }: { goal: Goal }) {
  const { t: tr, locale: uiLocale } = useTranslation();
  const detail = goal.deadline
    ? say(
        `فاضل ${formatAmount(goal.remainingAmount)} · الميعاد ${monthYearOf(goal.deadline, uiLocale)}`,
        `${formatAmount(goal.remainingAmount)} left · Due ${monthYearOf(goal.deadline, uiLocale)}`,
      )
    : say(
        `فاضل ${formatAmount(goal.remainingAmount)}`,
        `${formatAmount(goal.remainingAmount)} left`,
      );
  return (
    <section
      aria-label={goal.name}
      className="bg-hero flex flex-col items-center gap-3.5 rounded-lg px-5 py-7 text-center text-white"
    >
      <p className="text-caption-medium text-white/90">{tr('جمعت')}</p>
      <p className="tabular flex items-baseline gap-2.5">
        <span dir="ltr" className="text-[52px] leading-none font-bold">
          {formatAmount(goal.savedAmount)}
        </span>
        <span className="text-h3 text-white/80">
          {tr('من')} {formatAmount(goal.targetAmount)} {currencyLabel('EGP')}
        </span>
      </p>
      <div className="w-full">
        <GoalBar goal={goal} size="lg" track="bg-white/25" fill="bg-white" />
      </div>
      <p className="text-caption-medium text-white/90">{detail}</p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="flex min-w-0 flex-col items-start gap-1 p-4">
      <span className="text-caption text-ink-600">{label}</span>
      <span className="tabular text-h3 whitespace-nowrap">{value}</span>
    </Card>
  );
}

function ContributionRow({
  entry,
  onEdit,
  onDelete,
  busy,
}: {
  entry: GoalContribution;
  onEdit: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const { t: tr } = useTranslation();
  const deposit = entry.type === 'DEPOSIT';
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-sm [&_svg]:size-5',
            deposit ? 'bg-brand-50 text-brand-600' : 'bg-bg-soft text-ink-900',
          )}
        >
          {deposit ? <ArrowDownLeft /> : <ArrowUpRight />}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body-strong">
            {entry.note ?? (deposit ? tr('إيداع') : tr('سحب'))}
          </span>
          <span className="truncate text-caption text-ink-600">{contributionCaption(entry)}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Money value={deposit ? entry.amount : -entry.amount} signed size="s" />
        <Button
          size="icon"
          variant="secondary"
          aria-label={say(
            `تعديل ${entry.note ?? (deposit ? 'إيداع' : 'سحب')}`,
            `Edit ${entry.note ?? (deposit ? 'deposit' : 'withdrawal')}`,
          )}
          icon={<Pencil className="size-4" />}
          onClick={onEdit}
        />
        <button
          type="button"
          aria-label={say(
            `امسح ${entry.note ?? (deposit ? 'إيداع' : 'سحب')}`,
            `Delete ${entry.note ?? (deposit ? 'deposit' : 'withdrawal')}`,
          )}
          disabled={busy}
          onClick={onDelete}
          className="grid size-8 place-items-center rounded-full text-ink-400 hover:bg-bg-soft hover:text-danger-600"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </li>
  );
}

function DesktopActions({
  onEdit,
  onArchive,
  onDelete,
  confirmDelete,
  archiving,
  deleting,
}: {
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  confirmDelete: boolean;
  archiving: boolean;
  deleting: boolean;
}) {
  const { t: tr } = useTranslation();
  return (
    <>
      <Button variant="secondary" icon={<Pencil className="size-5" />} onClick={onEdit}>
        {tr('تعديل الهدف')}
      </Button>
      <Button
        variant="secondary"
        loading={archiving}
        icon={<Archive className="size-5" />}
        onClick={onArchive}
      >
        {tr('أرشف الهدف')}
      </Button>
      <Button
        variant={confirmDelete ? 'danger' : 'secondary'}
        className="text-danger-600"
        loading={deleting}
        icon={<Trash2 className="size-5" />}
        onClick={onDelete}
      >
        {confirmDelete ? tr('أكيد؟ هتتمسح نهائي') : tr('امسح الهدف')}
      </Button>
    </>
  );
}

export function GoalDetailPage() {
  const { t: tr, locale: uiLocale } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const desktop = useMediaQuery('(min-width: 640px)');
  const detail = useGoal(id);
  const update = useUpdateGoal();
  const remove = useDeleteGoal();
  const removeEntry = useDeleteContribution();
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState<ContributionType | null>(null);
  const [editingEntry, setEditingEntry] = useState<GoalContribution | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<GoalContribution | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const { goal, contributions } = detail.data;
  const left = monthsLeftLabel(goal.monthsLeft, uiLocale);
  const leave = { onSuccess: () => void navigate('/goals') };
  const edit = () => {
    setEditing(true);
  };
  const archive = () => {
    update.mutate({ id: goal.id, body: { archived: true } }, leave);
  };
  const askDelete = () => {
    if (confirmDelete) remove.mutate(goal.id, leave);
    else setConfirmDelete(true);
  };

  return (
    <>
      <DetailShell
        backTo="/goals"
        backLabel={tr('الأهداف')}
        compactActions={!desktop}
        actions={
          desktop ? (
            <DesktopActions
              onEdit={edit}
              onArchive={archive}
              onDelete={askDelete}
              confirmDelete={confirmDelete}
              archiving={update.isPending}
              deleting={remove.isPending}
            />
          ) : (
            <Menu
              label={tr('خيارات الهدف')}
              trigger={<Ellipsis className="size-5" aria-hidden />}
              triggerClassName="grid size-10 place-items-center rounded-full bg-bg-surface"
              items={[
                { label: tr('تعديل الهدف'), icon: Pencil, onSelect: edit },
                { label: tr('أرشف الهدف'), icon: Archive, onSelect: archive },
                {
                  label: tr('امسح الهدف'),
                  icon: Trash2,
                  danger: true,
                  onSelect: () => {
                    setConfirmDelete(true);
                  },
                },
              ]}
            />
          )
        }
        main={
          <>
            <div className="flex items-center gap-2.5">
              <h1 className="text-h2 sm:text-h1">{goal.name}</h1>
              <Badge tone={STATUS_BADGE_TONE[goal.status]}>{tr(STATUS_LABEL[goal.status])}</Badge>
            </div>
            <GoalHero goal={goal} />
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
              <Stat
                label={tr('متوقع')}
                value={goal.etaDate ? monthOf(goal.etaDate, uiLocale) : '—'}
              />
              {left !== null && <Stat label={tr('بقالك')} value={left} />}
              <Stat label={tr('شهريًا')} value={formatAmount(goal.monthlyContribution)} />
            </div>
            <div className="grid grid-cols-2 gap-3.5">
              <Button
                size="lg"
                icon={<Plus />}
                onClick={() => {
                  setMoving('DEPOSIT');
                }}
              >
                {tr('ضيف فلوس')}
              </Button>
              <Button
                size="lg"
                variant="secondary"
                icon={<ArrowUpRight />}
                onClick={() => {
                  setMoving('WITHDRAWAL');
                }}
              >
                {tr('اسحب')}
              </Button>
            </div>
          </>
        }
        aside={
          <Card className="p-6">
            <CardHeader title={tr('الإيداعات')} />
            {contributions.length === 0 ? (
              <p className="py-6 text-body text-ink-600">{tr('لسه مفيش حركات على الهدف ده.')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-line-default">
                {contributions.map((entry) => (
                  <ContributionRow
                    key={entry.id}
                    entry={entry}
                    onEdit={() => setEditingEntry(entry)}
                    busy={removeEntry.isPending}
                    onDelete={() => {
                      removeEntry.reset();
                      setDeletingEntry(entry);
                    }}
                  />
                ))}
              </ul>
            )}
          </Card>
        }
        footer={<MutationError error={update.error ?? remove.error} />}
      />
      {!desktop && (
        <Dialog
          open={confirmDelete}
          onClose={() => {
            setConfirmDelete(false);
          }}
          title={tr('تمسح الهدف؟')}
          footer={
            <>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  setConfirmDelete(false);
                }}
              >
                {tr('لأ')}
              </Button>
              <Button
                variant="danger"
                size="lg"
                loading={remove.isPending}
                onClick={() => {
                  remove.mutate(goal.id, leave);
                }}
              >
                {tr('امسح نهائي')}
              </Button>
            </>
          }
        >
          <p className="text-body">
            {say(
              `هيتمسح هدف «${goal.name}» وكل حركاته، ومش هتقدر ترجّعه.`,
              `The goal “${goal.name}” and all its activity will be deleted. This cannot be undone.`,
            )}
          </p>
        </Dialog>
      )}
      {editing && (
        <GoalDialog
          goal={goal}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {moving && (
        <ContributionDialog
          goal={goal}
          type={moving}
          onClose={() => {
            setMoving(null);
          }}
        />
      )}
      {editingEntry && (
        <ContributionDialog
          goal={goal}
          type={editingEntry.type}
          contribution={editingEntry}
          onClose={() => setEditingEntry(null)}
        />
      )}
      {deletingEntry && (
        <ConfirmDialog
          title={tr('احذف الحركة؟')}
          confirmLabel={tr('امسح نهائي')}
          busy={removeEntry.isPending}
          error={removeEntry.error}
          explain={correctionError}
          onClose={() => setDeletingEntry(null)}
          onConfirm={() =>
            removeEntry.mutate(
              { id: goal.id, contributionId: deletingEntry.id },
              { onSuccess: () => setDeletingEntry(null) },
            )
          }
        >
          {tr('الحركة هتتمسح من الهدف. رصيد الحساب مش هيتغير.')}
        </ConfirmDialog>
      )}
    </>
  );
}
