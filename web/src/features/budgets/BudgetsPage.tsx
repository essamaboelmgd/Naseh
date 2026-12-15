import { PiggyBank, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useBudgets } from '@/features/finance/hooks';
import { Money } from '@/features/finance/Money';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { BudgetCard } from './BudgetCard';
import { BudgetDialog } from './BudgetDialog';

export function BudgetsPage() {
  const budgets = useBudgets();
  const [adding, setAdding] = useState(false);

  if (budgets.isPending) return <PageSpinner />;
  if (budgets.isError) return <ErrorNote message={messageFor(budgets.error)} />;
  const { budgets: list, summary } = budgets.data;
  const percent =
    summary.totalBudgeted > 0 ? Math.round((summary.totalSpent / summary.totalBudgeted) * 100) : 0;
  const addButton = (
    <Button
      icon={<Plus className="size-5" />}
      onClick={() => {
        setAdding(true);
      }}
    >
      ميزانية جديدة
    </Button>
  );

  return (
    <>
      <PageHeader
        title="الميزانيات"
        description="حدّد سقف لكل فئة وشوف فاضل كام."
        action={list.length > 0 ? addButton : undefined}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<PiggyBank className="size-6" />}
            title="لسه معندكش ميزانيات"
            body="حط حد للأكل أو المواصلات أو أي فئة، وهنقولك لما تقرّب منه."
            action={addButton}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-caption text-ink-600">صرفت من إجمالي الميزانيات</span>
                <Money value={summary.totalSpent} size="xl" />
              </div>
              <span className="flex items-baseline gap-1 text-caption text-ink-600">
                من <Money value={summary.totalBudgeted} size="m" className="text-ink-900" />
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-pill bg-bg-soft">
              <div
                className="h-full rounded-pill bg-brand-500"
                style={{ width: `${Math.min(100, percent)}%` }}
              />
            </div>
            <span className="text-caption text-ink-600">{formatCount(percent)}% اتصرف</span>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((budget) => (
              <BudgetCard key={budget.id} budget={budget} />
            ))}
          </div>
        </div>
      )}
      {adding && (
        <BudgetDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
