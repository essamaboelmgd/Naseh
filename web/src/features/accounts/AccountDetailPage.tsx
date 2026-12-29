import { useTranslation } from '@/lib/i18n/useTranslation';
import { Archive, ArchiveRestore, Pencil, Plus, Scale, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { DetailShell } from '@/components/layout/DetailShell';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { AreaChart } from '@/features/finance/AreaChart';
import {
  useAccount,
  useDeleteAccount,
  useTransactions,
  useUpdateAccount,
} from '@/features/finance/hooks';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_KIND_LABEL, maskedNumber } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { useRecord } from '@/features/transactions/record-context';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { messageFor } from '@/lib/api/client';
import { formatShortDate } from '@/lib/format';
import { useBalancesHidden } from '@/features/settings/preferences';
import { AccountDialog } from './AccountDialog';
import { CardPanel } from './CardPanel';
import { AdjustDialog } from './AdjustDialog';

export function AccountDetailPage() {
  const { t: tr } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const record = useRecord();
  const hidden = useBalancesHidden();
  const detail = useAccount(id);
  const recent = useTransactions({ accountId: id, pageSize: 10 });
  const update = useUpdateAccount();
  const remove = useDeleteAccount();
  const [editing, setEditing] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const { account, history } = detail.data;
  const first = history[0];
  const last = history.at(-1);
  const error = update.error ?? remove.error;

  return (
    <>
      <DetailShell
        backTo="/accounts"
        backLabel={tr('الحسابات')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Scale className="size-5" />}
              onClick={() => {
                setAdjusting(true);
              }}
            >
              {tr('عدّل الرصيد')}
            </Button>
            <Button
              variant="secondary"
              icon={<Pencil className="size-5" />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل البيانات')}
            </Button>
            <Button
              variant="secondary"
              loading={update.isPending}
              icon={
                account.archived ? (
                  <ArchiveRestore className="size-5" />
                ) : (
                  <Archive className="size-5" />
                )
              }
              onClick={() => {
                update.mutate({ id: account.id, body: { archived: !account.archived } });
              }}
            >
              {account.archived ? tr('رجّعه من الأرشيف') : tr('أرشف الحساب')}
            </Button>
            <Button
              variant={confirmDelete ? 'danger' : 'secondary'}
              className="text-danger-500"
              loading={remove.isPending}
              icon={<Trash2 className="size-5" />}
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                remove.mutate(account.id, {
                  onSuccess: () => {
                    void navigate('/accounts');
                  },
                });
              }}
            >
              {confirmDelete ? tr('أكيد؟ هيتمسح هو وكل عملياته') : tr('امسح الحساب')}
            </Button>
            <ErrorNote message={error ? messageFor(error) : null} />
          </>
        }
        main={
          <>
            <Card className="flex flex-col gap-6 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <AccountIcon kind={account.kind} />
                  <div className="flex flex-col">
                    <h1 className="text-h2">{account.name}</h1>
                    <span className="text-caption text-ink-600">
                      {tr(ACCOUNT_KIND_LABEL[account.kind])}
                      {account.last4 && <span dir="ltr"> · {maskedNumber(account.last4)}</span>}
                      {account.archived && ` · ${tr('مؤرشف')}`}
                    </span>
                  </div>
                </div>
                {!account.archived && (
                  <Button
                    icon={<Plus className="size-5" />}
                    onClick={() => {
                      record({ accountId: account.id });
                    }}
                  >
                    {tr('سجّل عملية')}
                  </Button>
                )}
              </div>
              <Money value={account.balance} currency={account.currency} size="xl" privateBalance />
              {history.length > 1 && !hidden && (
                <div>
                  <AreaChart
                    values={history.map((point) => point.balance)}
                    label={tr('الرصيد آخر 30 يوم')}
                  />
                  {first && last && (
                    <div dir="ltr" className="mt-2 flex justify-between text-micro text-ink-400">
                      <span>{formatShortDate(first.date)}</span>
                      <span>{formatShortDate(last.date)}</span>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </>
        }
        aside={
          <>
            {account.kind === 'CREDIT_CARD' && (
              <CardPanel
                account={account}
                onPay={(owed) => {
                  record({
                    type: 'TRANSFER',
                    toAccountId: account.id,
                    ...(owed > 0 ? { amount: owed } : {}),
                  });
                }}
              />
            )}

            <Card className="p-6">
              <CardHeader
                title={tr('آخر العمليات')}
                action={
                  <Link
                    to={`/transactions?accountId=${account.id}`}
                    className="text-caption-medium text-brand-600 hover:underline"
                  >
                    {tr('الكل')}
                  </Link>
                }
              />
              <div className="mt-3 -mx-3">
                {recent.data?.items.length === 0 && (
                  <p className="px-3 py-6 text-body text-ink-600">
                    {tr('مفيش عمليات على الحساب ده لسه.')}
                  </p>
                )}
                {recent.data?.items.map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    accountId={account.id}
                  />
                ))}
              </div>
            </Card>
          </>
        }
      />

      {editing && (
        <AccountDialog
          open
          account={account}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
      {adjusting && (
        <AdjustDialog
          account={account}
          onClose={() => {
            setAdjusting(false);
          }}
        />
      )}
    </>
  );
}
