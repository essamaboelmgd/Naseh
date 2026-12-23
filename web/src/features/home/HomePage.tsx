import { useTranslation } from '@/lib/i18n/useTranslation';
import { WalletCards } from 'lucide-react';
import { Link } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { DailyFlowChart } from '@/features/finance/DailyFlowChart';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { useDashboard } from '@/features/finance/hooks';
import { SubscriptionCard } from '@/features/subscription/SubscriptionCard';
import { messageFor, type Dashboard, type Subscription } from '@/lib/api/client';
import { AccountsStrip } from './AccountsStrip';
import { BudgetsCard } from './BudgetsCard';
import { DebtsCard } from './DebtsCard';
import { HeroCard } from './HeroCard';
import { RecentCard } from './RecentCard';
import { GoalsCard } from './GoalsCard';
import { SafeToSpendCard } from './SafeToSpendCard';
import { AdvisorCard } from './SoonCards';
import { StatPanels } from './StatPanels';
import { TopCategories } from './TopCategories';
import { UpcomingCard } from './UpcomingCard';

export function HomePage() {
  const me = useMe();
  const dashboard = useDashboard();
  if (!me.data || dashboard.isPending) return <PageSpinner />;
  if (dashboard.isError) return <PageError message={messageFor(dashboard.error)} />;
  const data = dashboard.data;
  const name = me.data.user.name ?? '';
  const hasAccounts = data.accounts.accounts.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="sr-only">{name}</h2>
      {hasAccounts ? (
        <Overview data={data} subscription={me.data.subscription} />
      ) : (
        <NoAccounts subscription={me.data.subscription} />
      )}
    </div>
  );
}

function Overview({
  data,
  subscription,
}: {
  data: Dashboard;
  subscription: Subscription;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <HeroCard dashboard={data} />
        <div className="grid min-w-0 gap-4">
          <StatPanels dashboard={data} showChart={false} />
          <AdvisorCard />
          <AccountsStrip accounts={data.accounts.accounts} />
        </div>
        {data.daily.length > 0 && <Card className="min-w-0 p-5"><h2 className="mb-4 text-h3">{t('الدخل والصرف يوم بيوم')}</h2><DailyFlowChart daily={data.daily} currency={data.currency} /></Card>}
        <TopCategories dashboard={data} />
        <RecentCard transactions={data.recent} />
        <div className="grid min-w-0 gap-5"><BudgetsCard budgets={data.budgets} periodEnd={data.period.end} /><GoalsCard goals={data.goals} /></div>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        <UpcomingCard items={data.upcoming} />
        <DebtsCard debts={data.debts} currency={data.currency} />
        <SafeToSpendCard safe={data.safeToSpend} />
        <SubscriptionCard subscription={subscription} compact />
      </div>
    </>
  );
}

function NoAccounts({ subscription }: { subscription: Subscription }) {
  const { t: tr } = useTranslation();
  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <EmptyState
            icon={<WalletCards className="size-6" />}
            title={tr('لسه مفيش حسابات')}
            body={tr('ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا.')}
            action={
              <Link to="/accounts" className={buttonClass({ className: 'mt-3' })}>
                {tr('ضيف أول حساب')}
              </Link>
            }
          />
        </Card>
        <SubscriptionCard subscription={subscription} compact />
      </div>
    </>
  );
}
