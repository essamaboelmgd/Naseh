import { ArrowRight, Check, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  useDeleteSplit,
  useRegenerateToken,
  useSettleParticipant,
  useSplit,
} from '@/features/debts/hooks';
import { SettleDialog } from '@/features/debts/SettleDialog';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type SplitParticipant } from '@/lib/api/client';
import { formatAmount, formatCount, formatDate } from '@/lib/format';
import { ShareLink } from './ShareLink';

function participantState(participant: SplitParticipant) {
  if (participant.isMe) return { label: 'أنا', tone: 'neutral' as const };
  if (participant.settledAt) return { label: 'دفع', tone: 'brand' as const };
  if (participant.claimedPaidAt) return { label: 'بيقول إنه دفع', tone: 'info' as const };
  return { label: 'لسه', tone: 'warning' as const };
}

export function SplitDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useSplit(id);
  const regenerate = useRegenerateToken();
  const settle = useSettleParticipant();
  const remove = useDeleteSplit();
  const [settling, setSettling] = useState<SplitParticipant | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <ErrorNote message={messageFor(detail.error)} />;
  const split = detail.data;
  const names = new Map(split.participants.map((entry) => [entry.id, entry.name]));

  return (
    <>
      <Link
        to="/splits"
        className="mb-6 inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4" aria-hidden />
        تقسيم الفواتير
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-1">
              <h1 className="text-h2">{split.title}</h1>
              <span className="text-caption text-ink-600">
                {formatDate(split.occurredAt)} ·{' '}
                {split.method === 'EQUAL' ? 'بالتساوي' : 'بالأصناف'}
                {split.account && ` · ${split.account.name}`}
              </span>
            </div>
            <Money value={split.total} currency={split.currency} size="xl" />
            {(split.taxAmount > 0 || split.serviceAmount > 0) && (
              <p className="text-caption text-ink-600">
                الحساب {formatAmount(split.subtotal)}
                {split.taxAmount > 0 && ` + ضريبة ${formatCount(split.taxPercent)}%`}
                {split.serviceAmount > 0 && ` + خدمة ${formatCount(split.servicePercent)}%`}
              </p>
            )}
          </Card>

          <Card className="p-6">
            <CardHeader title="الأنصبة" />
            <ul className="mt-3 flex flex-col divide-y divide-line-default">
              {split.participants.map((participant) => {
                const state = participantState(participant);
                const canSettle = !participant.isMe && !participant.settledAt;
                return (
                  <li
                    key={participant.id}
                    aria-label={participant.name}
                    className="flex flex-wrap items-center gap-3 py-3"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-body-strong">{participant.name}</span>
                      <span className="flex items-center gap-2">
                        <Badge tone={state.tone}>{state.label}</Badge>
                        {participant.debtId && (
                          <Link
                            to={`/debts/${participant.debtId}`}
                            className="text-caption text-brand-600 hover:underline"
                          >
                            الدين
                          </Link>
                        )}
                      </span>
                    </div>
                    <Money value={participant.share} currency={split.currency} />
                    {canSettle && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Check className="size-4" />}
                        onClick={() => {
                          setSettling(participant);
                        }}
                      >
                        سجّل إنه دفع
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>

          {split.items.length > 0 && (
            <Card className="p-6">
              <CardHeader title="الأصناف" />
              <ul className="mt-3 flex flex-col divide-y divide-line-default">
                {split.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-body-strong">
                        {item.name}
                        {item.quantity > 1 && ` × ${formatCount(item.quantity)}`}
                      </span>
                      <span className="truncate text-caption text-ink-600">
                        {item.assignees.map((assignee) => names.get(assignee) ?? '').join('، ')}
                      </span>
                    </div>
                    <Money value={item.price * item.quantity} currency={split.currency} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3 p-6">
            <CardHeader title="لينك المشاركة" />
            <ShareLink
              path={split.publicUrlPath}
              title={split.title}
              regenerating={regenerate.isPending}
              error={regenerate.error}
              onRegenerate={() => {
                regenerate.mutate(split.id);
              }}
            />
          </Card>
          <Card className="flex flex-col gap-2 p-4">
            <Button
              variant={confirmDelete ? 'danger' : 'ghost'}
              className="justify-start text-danger-500"
              loading={remove.isPending}
              icon={<Trash2 className="size-5" />}
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                remove.mutateAsync(split.id).then(
                  () => navigate('/splits'),
                  () => undefined,
                );
              }}
            >
              {confirmDelete ? 'أكيد؟ هيتمسح هو وديونه' : 'امسح التقسيم'}
            </Button>
            <MutationError error={remove.error} />
          </Card>
        </div>
      </div>

      {settling && (
        <SettleDialog
          title={`${settling.name} دفع`}
          body={`هنسجّل إن ${settling.name} دفع نصيبه، ويتقفل الدين اللي عليه.`}
          confirmLabel="سجّل إنه دفع"
          pending={settle.isPending}
          error={settle.error}
          onSubmit={(accountId) => {
            settle.mutate(
              { id: split.id, pid: settling.id, accountId },
              {
                onSuccess: () => {
                  setSettling(null);
                },
              },
            );
          }}
          onClose={() => {
            setSettling(null);
            settle.reset();
          }}
        />
      )}
    </>
  );
}
