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
import { messageFor, type Dashboard, type Subscription } from '@/lib/api/client';
import { AccountsStrip } from './AccountsStrip';
import { BudgetsCard } from './BudgetsCard';
import { DebtsCard } from './DebtsCard';
import { HeroCard } from './HeroCard';
import { RecentCard } from './RecentCard';
import { GoalsCard } from './GoalsCard';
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

/**
 * Two columns that read on their own: the month on the wide side, what the person owns and owes on
 * the narrow one. On phones the columns dissolve and `order` interleaves the cards.
 */
function Overview({ data, subscription }: { data: Dashboard; subscription: Subscription }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 xl:grid xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-5">
        <HeroCard dashboard={data} />
        <div className="order-2 min-w-0">
          <StatPanels dashboard={data} />
        </div>
        <div className="order-3 min-w-0">
          <RecentCard transactions={data.recent} />
        </div>
        <div className="order-5 min-w-0">
          <TopCategories dashboard={data} />
        </div>
      </div>
      <div className="contents xl:flex xl:min-w-0 xl:flex-col xl:gap-5">
        <div className="order-1 min-w-0">
          <AccountsStrip accounts={data.accounts.accounts} summary={data.accounts.summary} />
        </div>
        <div className="order-4 grid min-w-0 items-start gap-5 md:max-xl:grid-cols-2">
          <UpcomingCard items={data.upcoming} />
          <BudgetsCard budgets={data.budgets} periodEnd={data.period.end} />
          <GoalsCard goals={data.goals} />
          <DebtsCard debts={data.debts} currency={data.currency} />
          <AdvisorCard />
          <SubscriptionCard subscription={subscription} compact />
        </div>
      </div>
    </div>
  );
}

function NoAccounts({ subscription }: { subscription: Subscription }) {
  const { t: tr } = useTranslation();
  return (
    <>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card data-tour="summary">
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
