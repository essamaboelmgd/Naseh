import { Archive, ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { useBudget, useDeleteBudget, useUpdateBudget } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { MutationError } from '@/features/finance/MutationError';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { messageFor } from '@/lib/api/client';
import { formatCount, formatShortDate } from '@/lib/format';

import { BudgetBar } from './BudgetBar';
import { BudgetDialog } from './BudgetDialog';
import { HistoryBars } from './HistoryBars';
import { PERIOD_LABEL, STATUS_BADGE, STATUS_LABEL, daysLeftLabel } from './budget-status';

export function BudgetDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useBudget(id);
  const update = useUpdateBudget();
  const remove = useDeleteBudget();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <ErrorNote message={messageFor(detail.error)} />;
  const { budget, history, transactions } = detail.data;
  const over = budget.remaining < 0;

  return (
    <>
      <Link
        to="/budgets"
        className="mb-6 inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4" aria-hidden />
        الميزانيات
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h1 className="text-h2">{budget.name}</h1>
                <span className="text-caption text-ink-600">
                  {PERIOD_LABEL[budget.period]} · من {formatShortDate(budget.range.start)} ·{' '}
                  {daysLeftLabel(budget.daysLeft)}
                </span>
              </div>
              <Badge tone={STATUS_BADGE[budget.status]}>{STATUS_LABEL[budget.status]}</Badge>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <Money value={budget.spent} size="xl" />
              <span className="flex items-baseline gap-1 text-caption text-ink-600">
                من <Money value={budget.amount} size="m" className="text-ink-900" />
              </span>
            </div>
            <BudgetBar budget={budget} size="lg" />
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-caption text-ink-600">
              {over ? (
                <span className="inline-flex items-baseline gap-1 text-danger-500">
                  عديت الحد بـ <Money value={-budget.remaining} size="s" />
                </span>
              ) : (
                <span className="inline-flex flex-wrap items-baseline gap-1">
                  باقي <Money value={budget.remaining} size="s" className="text-ink-900" />
                  {' · '}تقدر تصرف{' '}
                  <Money value={budget.dailyAllowance} size="s" className="text-ink-900" /> في اليوم
                </span>
              )}
              <span>{formatCount(budget.percent)}%</span>
            </div>
          </Card>

          <Card className="p-6">
            <CardHeader title="آخر 6 فترات" description="الخط المتقطع هو الحد." />
            <div className="mt-6">
              <HistoryBars periods={history} />
            </div>
          </Card>

          <Card className="p-6">
            <CardHeader title="العمليات المحسوبة" />
            <div className="mt-3 -mx-3">
              {transactions.length === 0 ? (
                <p className="px-3 py-6 text-body text-ink-600">
                  مفيش مصروفات على الفئات دي في الفترة دي.
                </p>
              ) : (
                transactions.map((transaction) => (
                  <TransactionRow key={transaction.id} transaction={transaction} />
                ))
              )}
            </div>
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
            تعديل الميزانية
          </Button>
          <Button
            variant="ghost"
            className="justify-start"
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
            أرشف الميزانية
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
              remove.mutate(budget.id, {
                onSuccess: () => {
                  void navigate('/budgets');
                },
              });
            }}
          >
            {confirmDelete ? 'أكيد؟ هتتمسح نهائي' : 'امسح الميزانية'}
          </Button>
          <MutationError error={update.error ?? remove.error} />
        </Card>
      </div>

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
