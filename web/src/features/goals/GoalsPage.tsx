import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { ArrowUpRight, Plus, Target } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { AdvisorSoon } from '@/features/home/SoonCards';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { messageFor, type Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { ContributionDialog } from './ContributionDialog';
import { GoalCard } from './GoalCard';
import { GoalDialog } from './GoalDialog';
import { GoalsChart } from './GoalsChart';
import { GoalHeroPhone, GoalRowsPhone } from './GoalsPhone';
import { LastCompletedCard } from './LastCompletedCard';
import { NearestGoalCard } from './NearestGoalCard';
import { RecentContributions } from './RecentContributions';
import { useGoals } from './hooks';
import { goalsLabel } from './goal-text';

export function GoalsPage() {
  const { t: tr, locale: uiLocale, currency } = useTranslation();
  const goals = useGoals();
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [adding, setAdding] = useState(false);
  const [depositing, setDepositing] = useState<Goal | null>(null);

  if (goals.isPending) return <PageSpinner />;
  if (goals.isError) return <PageError message={messageFor(goals.error)} />;
  const { goals: list, summary } = goals.data;
  const active = list.filter((goal) => goal.status !== 'DONE');
  const nearest = list.find((goal) => goal.id === summary.nearestId) ?? null;
  const lead = active.find((goal) => goal.priority) ?? nearest;
  const add = () => {
    setAdding(true);
  };

  const description =
    summary.activeCount > 0
      ? uiLocale === 'en'
        ? `Saving ${formatAmount(summary.plannedMonthly)} ${currency('EGP')} per month towards ${goalsLabel(summary.activeCount, uiLocale)}`
        : say(
            `بتحوّش ${formatAmount(summary.plannedMonthly)} ج.م في الشهر على ${goalsLabel(summary.activeCount, uiLocale)}`,
            `Saving ${formatAmount(summary.plannedMonthly)} ${currency('EGP')} per month towards ${goalsLabel(summary.activeCount, 'en')}`,
          )
      : tr('حدّد هدف وابدأ حوّش له كل شهر.');

  return (
    <>
      <div>
        <PageHeader
          title={tr('أهدافك')}
          description={description}
          deskDescription
          className="max-lg:mb-0"
          action={
            desktop && (
              <>
                <Button data-tour="goals" onClick={add}>
                  {tr('هدف جديد')}
                </Button>
                {nearest && (
                  <Button
                    variant="secondary"
                    icon={<ArrowUpRight />}
                    onClick={() => {
                      setDepositing(nearest);
                    }}
                  >
                    {tr('حوّل لهدف')}
                  </Button>
                )}
              </>
            )
          }
        />
        {!desktop && (
          <button
            type="button"
            data-tour="goals"
            aria-label={tr('هدف جديد')}
            onClick={add}
            className="ms-auto mb-4 grid size-10 place-items-center rounded-full bg-ink-900 text-white"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target className="size-6" />}
            title={tr('لسه معندكش أهداف')}
            body={tr('صندوق طوارئ، عربية، مصيف: حدّد المبلغ وحوّش له كل شهر.')}
          />
        </Card>
      ) : desktop ? (
        <div className="flex flex-col gap-5">
          <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_420px]">
            {nearest ? (
              <NearestGoalCard
                goal={nearest}
                onDeposit={() => {
                  setDepositing(nearest);
                }}
              />
            ) : (
              <Card className="grid place-items-center p-7 text-body text-ink-600">
                {tr('كل أهدافك اتحققت.')}
              </Card>
            )}
            <GoalsChart summary={summary} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            {list
              .filter((goal) => goal.id !== nearest?.id && goal.status !== 'DONE')
              .map((goal) => (
                <GoalCard key={goal.id} goal={goal} />
              ))}
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_456px]">
            <RecentContributions items={summary.recentContributions} />
            <div className="flex flex-col gap-4">
              <AdvisorSoon />
              {summary.lastCompleted && <LastCompletedCard goal={summary.lastCompleted} />}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {lead && <GoalHeroPhone goal={lead} />}
          {active.some((goal) => goal.id !== lead?.id) && (
            <GoalRowsPhone goals={active.filter((goal) => goal.id !== lead?.id)} />
          )}
          {summary.lastCompleted && <LastCompletedCard goal={summary.lastCompleted} />}
        </div>
      )}

      {adding && (
        <GoalDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
      {depositing && (
        <ContributionDialog
          goal={depositing}
          type="DEPOSIT"
          onClose={() => {
            setDepositing(null);
          }}
        />
      )}
    </>
  );
}
