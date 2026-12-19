import { useTranslation } from '@/lib/i18n/useTranslation';
import { WalletCards } from 'lucide-react';
import { Link } from 'react-router';
import { PageError } from '@/components/ui/Alert';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { useDashboard } from '@/features/finance/hooks';
import { SubscriptionCard } from '@/features/subscription/SubscriptionCard';
import { useRecord } from '@/features/transactions/record-context';
import { messageFor, type Dashboard, type Subscription } from '@/lib/api/client';
import { AccountsStrip } from './AccountsStrip';
import { BudgetsCard } from './BudgetsCard';
import { DebtsCard } from './DebtsCard';
import { HeroCard } from './HeroCard';
import { HomeHeader, HomeTopBar } from './HomeHeader';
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
  const record = useRecord();
  if (!me.data || dashboard.isPending) return <PageSpinner />;
  if (dashboard.isError) return <PageError message={messageFor(dashboard.error)} />;
  const data = dashboard.data;
  const name = me.data.user.name ?? '';
  const hasAccounts = data.accounts.accounts.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <HomeHeader
        name={name}
        onRecord={
          hasAccounts
            ? () => {
                record();
              }
            : null
        }
      />
      {hasAccounts ? (
        <Overview data={data} name={name} subscription={me.data.subscription} />
      ) : (
        <NoAccounts name={name} subscription={me.data.subscription} />
      )}
    </div>
  );
}

function Overview({
  data,
  name,
  subscription,
}: {
  data: Dashboard;
  name: string;
  subscription: Subscription;
}) {
  return (
    <>
      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_460px]">
        <div className="max-lg:bg-hero max-lg:-mx-5 max-lg:-mt-10 lg:contents">
          <HomeTopBar name={name} />
          <HeroCard dashboard={data} />
        </div>
        <div className="flex min-w-0 flex-col gap-4 max-lg:relative max-lg:-mx-5 max-lg:-mt-6 max-lg:rounded-t-lg max-lg:bg-bg-canvas max-lg:px-5 max-lg:pt-3 lg:contents">
          <span
            aria-hidden
            className="mx-auto h-[5px] w-10 rounded-pill bg-line-default lg:hidden"
          />
          <div className="flex min-w-0 flex-col lg:order-3 [&>*]:flex-1">
            <AccountsStrip accounts={data.accounts.accounts} />
          </div>
          <div className="flex flex-col gap-4 lg:order-2 lg:gap-5">
            <SafeToSpendCard safe={data.safeToSpend} />
            <StatPanels dashboard={data} />
            <AdvisorCard />
          </div>
          <div className="flex flex-col lg:order-4 [&>*]:flex-1">
            <BudgetsCard budgets={data.budgets} periodEnd={data.period.end} />
          </div>
          <div className="flex min-w-0 flex-col lg:order-5 [&>*]:flex-1">
            <RecentCard transactions={data.recent} />
          </div>
          <div className="flex flex-col lg:order-6 [&>*]:flex-1">
            <GoalsCard goals={data.goals} />
          </div>
        </div>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2 lg:gap-5 xl:grid-cols-4">
        <UpcomingCard items={data.upcoming} />
        <DebtsCard debts={data.debts} currency={data.currency} />
        <TopCategories dashboard={data} />
        <SubscriptionCard subscription={subscription} compact />
      </div>
    </>
  );
}

function NoAccounts({ name, subscription }: { name: string; subscription: Subscription }) {
  const { t: tr } = useTranslation();
  return (
    <>
      <div className="max-lg:bg-hero max-lg:-mx-5 max-lg:-mt-10 max-lg:pb-5 lg:hidden">
        <HomeTopBar name={name} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_460px]">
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
