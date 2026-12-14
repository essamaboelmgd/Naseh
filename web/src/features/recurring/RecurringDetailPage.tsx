import { Archive, ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDeleteRecurring, useRecurring, useUpdateRecurring } from '@/features/finance/hooks';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type RecurringOccurrence } from '@/lib/api/client';
import { formatKeyLong } from '@/lib/date-key';
import { KIND_ICON, KIND_TONE } from './kind-icons';
import { RecurringActions } from './RecurringActions';
import { RecurringDialog } from './RecurringDialog';
import {
  FREQUENCY_LABEL,
  KIND_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  dueLabel,
  installmentText,
} from './recurring-labels';

const OCCURRENCE_LABEL: Record<RecurringOccurrence['status'], string> = {
  PAID: 'اتدفع',
  PAID_OUTSIDE: 'اتدفع برّه',
  SKIPPED: 'مش مستحق',
};

export function RecurringDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useRecurring(id);
  const update = useUpdateRecurring();
  const remove = useDeleteRecurring();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <ErrorNote message={messageFor(detail.error)} />;
  const { recurring: item, occurrences } = detail.data;
  const { installment } = item;

  return (
    <>
      <Link
        to="/recurring"
        className="mb-6 inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4" aria-hidden />
        المدفوعات المتكررة
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} />
                <div className="flex flex-col">
                  <h1 className="text-h2">{item.name}</h1>
                  <span className="text-caption text-ink-600">
                    {KIND_LABEL[item.kind]} · {FREQUENCY_LABEL[item.frequency]}
                    {item.account && ` · ${item.account.name}`}
                    {item.category && ` · ${item.category.name}`}
                  </span>
                </div>
              </div>
              <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
            </div>
            <Money value={item.amount} currency={item.currency} size="xl" />
            {item.status !== 'FINISHED' && (
              <p className="text-body text-ink-600">
                الاستحقاق الجاي {formatKeyLong(item.nextDueDate)} · {dueLabel(item.daysUntilDue)}
              </p>
            )}
            {installment && item.totalInstallments && (
              <div className="flex flex-col gap-2">
                <div
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={installment.progressPercent}
                  aria-label="تقدم الأقساط"
                  className="h-3 overflow-hidden rounded-pill bg-bg-soft"
                >
                  <div
                    className="h-full rounded-pill bg-info-500"
                    style={{ width: `${Math.max(2, installment.progressPercent)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-caption text-ink-600">
                  <span>{installmentText(installment, item.totalInstallments)}</span>
                  <span className="inline-flex items-baseline gap-1">
                    فاضل{' '}
                    <Money value={installment.remainingAmount} currency={item.currency} size="s" />
                  </span>
                </div>
              </div>
            )}
            <RecurringActions item={item} showUndo />
          </Card>

          <Card className="p-6">
            <CardHeader title="السجل" />
            {occurrences.length === 0 ? (
              <p className="mt-4 text-body text-ink-600">لسه مفيش دفعات اتسجلت.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-line-default">
                {occurrences.map((occurrence) => (
                  <li key={occurrence.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex flex-col">
                      <span className="text-body-strong">{formatKeyLong(occurrence.dueDate)}</span>
                      <span className="text-caption text-ink-600">
                        {OCCURRENCE_LABEL[occurrence.status]}
                      </span>
                    </div>
                    {occurrence.status !== 'SKIPPED' && (
                      <Money value={occurrence.amount} currency={item.currency} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="flex flex-col gap-2 p-4">
          <Button
            variant="ghost"
            className="justify-start"
            icon={<Pencil className="size-5" />}
            onClick={() => {
              setEditing(true);
            }}
          >
            تعديل الدفعة
          </Button>
          <Button
            variant="ghost"
            className="justify-start"
            loading={update.isPending}
            icon={<Archive className="size-5" />}
            onClick={() => {
              update.mutate(
                { id: item.id, body: { archived: true } },
                {
                  onSuccess: () => {
                    void navigate('/recurring');
                  },
                },
              );
            }}
          >
            أرشف الدفعة
          </Button>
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
              remove.mutate(item.id, {
                onSuccess: () => {
                  void navigate('/recurring');
                },
              });
            }}
          >
            {confirmDelete ? 'أكيد؟ هتتمسح نهائي' : 'امسح الدفعة'}
          </Button>
          <MutationError error={update.error ?? remove.error} />
        </Card>
      </div>

      {editing && (
        <RecurringDialog
          item={item}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
