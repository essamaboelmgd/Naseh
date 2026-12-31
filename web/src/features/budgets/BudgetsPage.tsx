import { useTranslation } from '@/lib/i18n/useTranslation';
import { PiggyBank, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useBudgets, useDashboard } from '@/features/finance/hooks';
import { AdvisorSoon } from '@/features/home/SoonCards';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor } from '@/lib/api/client';
import { BudgetCard } from './BudgetCard';
import { BudgetDialog } from './BudgetDialog';
import { BudgetRows, BudgetsHero } from './BudgetsPhone';
import { totalsOf } from './budget-totals';
import { BudgetsSummary } from './BudgetsSummary';
import { SpendDonut } from './SpendDonut';
import { periodLine } from './period-line';

export function BudgetsPage() {
  const { t: tr, locale } = useTranslation();
  const budgets = useBudgets();
  const dashboard = useDashboard();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [adding, setAdding] = useState(false);

  if (budgets.isPending || dashboard.isPending) return <PageSpinner />;
  if (budgets.isError) return <PageError message={messageFor(budgets.error)} />;
  if (dashboard.isError) return <PageError message={messageFor(dashboard.error)} />;
  const { budgets: list, summary } = budgets.data;
  const period = periodLine(dashboard.data.period, locale);
  const totals = totalsOf(list, summary);
  const add = () => {
    setAdding(true);
  };

  return (
    <>
      <div>
        <PageHeader
          title={tr('الميزانيات')}
          description={list.length > 0 ? period.line : tr('حدّد سقف لكل فئة وشوف فاضل كام.')}
          deskDescription
          className="max-lg:mb-0"
          action={
            desktop && (
              <Button data-tour="budgets" icon={<Plus />} onClick={add}>
                {tr('ميزانية جديدة')}
              </Button>
            )
          }
        />
        {!desktop && (
          <button
            type="button"
            data-tour="budgets"
            aria-label={tr('ميزانية جديدة')}
            onClick={add}
            className="ms-auto mb-4 grid size-10 place-items-center rounded-full bg-ink-900 text-white"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        )}
      </div>

      <Link to="/categories" className={buttonClass({ variant: 'secondary', className: 'mb-4' })}>
        {tr('إدارة الفئات')}
      </Link>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<PiggyBank className="size-6" />}
            title={tr('لسه معندكش ميزانيات')}
            body={tr('حط حد للأكل أو المواصلات أو أي فئة، وهنقولك لما تقرّب منه.')}
          />
        </Card>
      ) : desktop ? (
        <div className="flex flex-col gap-5">
          <BudgetsSummary totals={totals} />
          <div className="grid items-start gap-5">
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              {list.map((budget) => (
                <BudgetCard key={budget.id} budget={budget} />
              ))}
            </div>
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <SpendDonut dashboard={dashboard.data} month={period.month} />
              <AdvisorSoon />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          <BudgetsHero totals={totals} month={period.month} daysLeft={period.daysLeft} />
          <BudgetRows budgets={list} />
          <AdvisorSoon />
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
