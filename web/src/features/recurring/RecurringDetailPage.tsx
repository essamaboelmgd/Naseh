import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Archive, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DetailShell } from '@/components/layout/DetailShell';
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
  const { t: tr, locale: uiLocale } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useRecurring(id);
  const update = useUpdateRecurring();
  const remove = useDeleteRecurring();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const { recurring: item, occurrences } = detail.data;
  const { installment } = item;

  return (
    <>
      <DetailShell
        backTo="/recurring"
        backLabel={tr('المدفوعات المتكررة')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Pencil className="size-5" />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل الدفعة')}
            </Button>
            <Button
              variant="secondary"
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
              {tr('أرشف الدفعة')}
            </Button>
            <Button
              variant={confirmDelete ? 'danger' : 'secondary'}
              className="text-danger-600"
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
              {tr(confirmDelete ? 'أكيد؟ هتتمسح نهائي' : 'امسح الدفعة')}
            </Button>
          </>
        }
        main={
          <>
            <Card className="flex flex-col gap-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <IconBadge icon={KIND_ICON[item.kind]} tone={KIND_TONE[item.kind]} />
                  <div className="flex flex-col">
                    <h1 className="text-h2">{item.name}</h1>
                    <span className="text-caption text-ink-600">
                      {tr(KIND_LABEL[item.kind])} · {tr(FREQUENCY_LABEL[item.frequency])}
                      {item.account && ` · ${item.account.name}`}
                      {item.category && ` · ${categoryName(item.category)}`}
                    </span>
                  </div>
                </div>
                <Badge tone={STATUS_TONE[item.status]}>{tr(STATUS_LABEL[item.status])}</Badge>
              </div>
              <Money value={item.amount} currency={item.currency} size="xl" />
              {item.status !== 'FINISHED' && (
                <p className="text-body text-ink-600">
                  {tr('الاستحقاق الجاي')} {formatKeyLong(item.nextDueDate)} ·{' '}
                  {dueLabel(item.daysUntilDue, uiLocale)}
                </p>
              )}
              {installment && item.totalInstallments && (
                <div className="flex flex-col gap-2">
                  <div
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={installment.progressPercent}
                    aria-label={tr('تقدم الأقساط')}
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
                      {tr('فاضل')}{' '}
                      <Money
                        value={installment.remainingAmount}
                        currency={item.currency}
                        size="s"
                      />
                    </span>
                  </div>
                </div>
              )}
              <RecurringActions item={item} showUndo />
            </Card>
          </>
        }
        aside={
          <>
            <Card className="p-6">
              <CardHeader title={tr('السجل')} />
              {occurrences.length === 0 ? (
                <p className="mt-4 text-body text-ink-600">{tr('لسه مفيش دفعات اتسجلت.')}</p>
              ) : (
                <ul className="mt-3 flex flex-col divide-y divide-line-default">
                  {occurrences.map((occurrence) => (
                    <li
                      key={occurrence.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="flex flex-col">
                        <span className="text-body-strong">
                          {formatKeyLong(occurrence.dueDate)}
                        </span>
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
          </>
        }
        footer={<MutationError error={update.error ?? remove.error} />}
      />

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
