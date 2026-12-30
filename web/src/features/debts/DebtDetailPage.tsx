import { useTranslation } from '@/lib/i18n/useTranslation';
import { HandCoins, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DetailShell } from '@/components/layout/DetailShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { messageFor, type DebtPayment } from '@/lib/api/client';
import { correctionError } from '@/features/finance/correction-error';
import { formatDate, joinDetails } from '@/lib/format';
import { formatKeyLong, toDateKey } from '@/lib/date-key';
import { say } from '@/lib/i18n/ui-text';
import { DebtDialog } from './DebtDialog';
import {
  DIRECTION_LABEL,
  DIRECTION_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  debtDueLabel,
} from './debt-labels';
import { DebtProgress } from './DebtProgress';
import { useDebt, useDeleteDebt, useDeletePayment } from './hooks';
import { PaymentDialog } from './PaymentDialog';

export function DebtDetailPage() {
  const { t: tr, locale: uiLocale } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useDebt(id);
  const remove = useDeleteDebt();
  const removePayment = useDeletePayment();
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmPayment, setConfirmPayment] = useState<DebtPayment | null>(null);
  const [editingPayment, setEditingPayment] = useState<DebtPayment | null>(null);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const debt = detail.data;
  const settled = debt.status === 'SETTLED';

  return (
    <>
      <DetailShell
        backTo="/debts"
        backLabel={tr('الديون')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Pencil className="size-5" />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل الدين')}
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
                remove.mutateAsync(debt.id).then(
                  () => navigate('/debts'),
                  () => undefined,
                );
              }}
            >
              {confirmDelete ? tr('أكيد؟ هيتمسح هو وسداده') : tr('امسح الدين')}
            </Button>
          </>
        }
        main={
          <>
            <Card className="flex flex-col gap-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h1 className="text-h2">{debt.title}</h1>
                  <span className="text-caption text-ink-600">
                    <span className={DIRECTION_TONE[debt.direction]}>
                      {tr(DIRECTION_LABEL[debt.direction])}
                    </span>
                    {' · '}
                    <Link to={`/people/${debt.person.id}`} className="hover:underline">
                      {debt.person.name}
                    </Link>
                    {debt.groupName && ` · ${debt.groupName}`}
                  </span>
                </div>
                <Badge tone={STATUS_TONE[debt.status]}>{tr(STATUS_LABEL[debt.status])}</Badge>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-caption text-ink-600">{tr('لسه فاضل')}</span>
                  <Money value={debt.remaining} currency={debt.currency} size="xl" />
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-caption text-ink-600">{tr('إجمالي الدين')}</span>
                  <Money value={debt.amount} currency={debt.currency} size="m" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <DebtProgress debt={debt} label={tr('نسبة السداد')} className="h-3" />
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-caption text-ink-600">
                  <span className="inline-flex items-baseline gap-1">
                    {tr('اتسدد')} <Money value={debt.paid} currency={debt.currency} size="s" />
                  </span>
                  <span>{debtDueLabel(debt, uiLocale)}</span>
                </div>
              </div>

              <dl className="divide-y divide-line-default border-y border-line-default text-body">
                <Fact label={tr('اتسجل')}>{formatDate(debt.occurredAt)}</Fact>
                {debt.dueAt && (
                  <Fact label={tr('ميعاد السداد')}>
                    {formatKeyLong(toDateKey(new Date(debt.dueAt)))}
                  </Fact>
                )}
                {debt.account && <Fact label={tr('الحساب')}>{debt.account.name}</Fact>}
                <Fact label={tr('صافي الثروة')}>
                  {debt.includeInNetWorth ? tr('محسوب') : tr('مش محسوب')}
                </Fact>
                {debt.note && <Fact label={tr('ملاحظة')}>{debt.note}</Fact>}
              </dl>

              {!settled && (
                <Button
                  icon={<HandCoins className="size-5" />}
                  onClick={() => {
                    setPaying(true);
                  }}
                >
                  {tr('سجّل سداد')}
                </Button>
              )}
            </Card>
          </>
        }
        aside={
          <>
            <Card className="p-6">
              <CardHeader title={tr('السداد')} />
              {debt.payments.length === 0 ? (
                <p className="mt-4 text-body text-ink-600">{tr('لسه مفيش سداد اتسجل.')}</p>
              ) : (
                <ul className="mt-3 flex flex-col divide-y divide-line-default">
                  {debt.payments.map((payment) => (
                    <li key={payment.id} className="flex items-center gap-3 py-3">
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="text-body-strong">{formatDate(payment.occurredAt)}</span>
                        <span className="truncate text-caption text-ink-600">
                          {joinDetails([payment.account?.name, payment.note]) || tr('من غير حساب')}
                        </span>
                      </div>
                      <Money value={payment.amount} currency={debt.currency} />
                      <Button
                        size="icon"
                        variant="secondary"
                        aria-label={say(
                          `تعديل سداد ${formatDate(payment.occurredAt)}`,
                          `Edit payment from ${formatDate(payment.occurredAt)}`,
                        )}
                        icon={<Pencil className="size-4" />}
                        onClick={() => setEditingPayment(payment)}
                      />
                      <button
                        type="button"
                        aria-label={say(
                          `امسح سداد ${formatDate(payment.occurredAt)}`,
                          `Delete payment from ${formatDate(payment.occurredAt)}`,
                        )}
                        onClick={() => {
                          removePayment.reset();
                          setConfirmPayment(payment);
                        }}
                        className="grid size-9 place-items-center rounded-full text-ink-600 hover:bg-bg-soft hover:text-danger-600"
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        }
        footer={<MutationError error={remove.error} />}
      />

      {editing && (
        <DebtDialog
          debt={debt}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {paying && (
        <PaymentDialog
          debt={debt}
          onClose={() => {
            setPaying(false);
          }}
        />
      )}
      {editingPayment && (
        <PaymentDialog
          debt={debt}
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
        />
      )}
      {confirmPayment && (
        <ConfirmDialog
          title={tr('احذف السداد؟')}
          confirmLabel={tr('امسح نهائي')}
          busy={removePayment.isPending}
          error={removePayment.error}
          explain={correctionError}
          onClose={() => setConfirmPayment(null)}
          onConfirm={() =>
            removePayment.mutate(
              { id: debt.id, paymentId: confirmPayment.id },
              { onSuccess: () => setConfirmPayment(null) },
            )
          }
        >
          {tr(
            'السداد هيتشال من الدين. لو كان مربوط بحساب، حركة الفلوس هتتمسح ورصيد الحساب هيتعدل هو وأي استرجاع عليها.',
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-caption text-ink-600">{label}</dt>
      <dd className="text-body-strong text-end">{children}</dd>
    </div>
  );
}
