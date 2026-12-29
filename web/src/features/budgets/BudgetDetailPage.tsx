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
import { useBudget, useDeleteBudget, useUpdateBudget } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

import { BudgetBar } from './BudgetBar';
import { BudgetDialog } from './BudgetDialog';
import { HistoryBars } from './HistoryBars';
import { PERIOD_LABEL, STATUS_BADGE, STATUS_LABEL, daysLeftLabel } from './budget-status';

export function BudgetDetailPage() {
  const { t: tr, locale: uiLocale, dates } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useBudget(id);
  const update = useUpdateBudget();
  const remove = useDeleteBudget();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;
  const { budget, history, transactions } = detail.data;
  const over = budget.remaining < 0;

  return (
    <>
      <DetailShell
        backTo="/budgets"
        backLabel={tr('الميزانيات')}
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Pencil className="size-5" />}
              onClick={() => {
                setEditing(true);
              }}
            >
              {tr('تعديل الميزانية')}
            </Button>
            <Button
              variant="secondary"
              loading={update.isPending}
              icon={<Archive className="size-5" />}
              onClick={() => {
                update.mutate(
                  { id: budget.id, body: { archived: true } },
                  {
                    onSuccess: () => {
                      void navigate('/budgets');
                    },
                  },
                );
              }}
            >
              {tr('أرشف الميزانية')}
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
                remove.mutate(budget.id, {
                  onSuccess: () => {
                    void navigate('/budgets');
                  },
                });
              }}
            >
              {confirmDelete ? tr('أكيد؟ هتتمسح نهائي') : tr('امسح الميزانية')}
            </Button>
          </>
        }
        main={
          <>
            <Card className="flex flex-col gap-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h1 className="text-h2">{budget.name}</h1>
                  <span className="text-caption text-ink-600">
                    {tr(PERIOD_LABEL[budget.period])} · {say('من', 'from')}{' '}
                    {dates.shortDate(budget.range.start)} ·{' '}
                    {daysLeftLabel(budget.daysLeft, uiLocale)}
                  </span>
                </div>
                <Badge tone={STATUS_BADGE[budget.status]}>{tr(STATUS_LABEL[budget.status])}</Badge>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <Money value={budget.spent} size="xl" />
                <span className="flex items-baseline gap-1 text-caption text-ink-600">
                  {tr('من')} <Money value={budget.amount} size="m" className="text-ink-900" />
                </span>
              </div>
              <BudgetBar budget={budget} size="lg" />
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-caption text-ink-600">
                {over ? (
                  <span className="inline-flex items-baseline gap-1 text-danger-600">
                    {tr('عديت الحد بـ')} <Money value={-budget.remaining} size="s" />
                  </span>
                ) : (
                  <span className="inline-flex flex-wrap items-baseline gap-1">
                    {tr('باقي')}{' '}
                    <Money value={budget.remaining} size="s" className="text-ink-900" />
                    {' · '}
                    {tr('تقدر تصرف')}{' '}
                    <Money value={budget.dailyAllowance} size="s" className="text-ink-900" />
                    {tr('في اليوم')}
                  </span>
                )}
                <span>{formatCount(budget.percent)}%</span>
              </div>
            </Card>
          </>
        }
        aside={
          <>
            <Card className="p-6">
              <CardHeader title={tr('آخر 6 فترات')} description={tr('الخط المتقطع هو الحد.')} />
              <div className="mt-6">
                <HistoryBars periods={history} />
              </div>
            </Card>

            <Card className="p-6">
              <CardHeader title={tr('العمليات المحسوبة')} />
              <div className="mt-3 -mx-3">
                {transactions.length === 0 ? (
                  <p className="px-3 py-6 text-body text-ink-600">
                    {tr('مفيش مصروفات على الفئات دي في الفترة دي.')}
                  </p>
                ) : (
                  transactions.map((transaction) => (
                    <TransactionRow key={transaction.id} transaction={transaction} />
                  ))
                )}
              </div>
            </Card>
          </>
        }
        footer={<MutationError error={update.error ?? remove.error} />}
      />

      {editing && (
        <BudgetDialog
          budget={budget}
          onClose={() => {
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
