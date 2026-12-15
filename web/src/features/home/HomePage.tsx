import { Plus, WalletCards } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { useDashboard } from '@/features/finance/hooks';
import { SubscriptionCard } from '@/features/subscription/SubscriptionCard';
import { Money } from '@/features/finance/Money';
import { useRecord } from '@/features/transactions/record-context';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { messageFor } from '@/lib/api/client';
import { BudgetsCard } from './BudgetsCard';
import { DebtsCard } from './DebtsCard';
import { SpendingHero } from './SpendingHero';
import { TopCategories } from './TopCategories';
import { UpcomingCard } from './UpcomingCard';

function greeting(hour: number) {
  if (hour < 12) return 'صباح الخير';
  if (hour < 18) return 'نهارك سعيد';
  return 'مساء الخير';
}

export function HomePage() {
  const me = useMe();
  const dashboard = useDashboard();
  const record = useRecord();
  if (!me.data || dashboard.isPending) return <PageSpinner />;
  if (dashboard.isError) return <ErrorNote message={messageFor(dashboard.error)} />;
  const data = dashboard.data;
  const hasAccounts = data.accounts.accounts.length > 0;
  const subscription = <SubscriptionCard subscription={me.data.subscription} compact />;

  return (
    <>
      <PageHeader
        title={`${greeting(new Date().getHours())}، ${me.data.user.name ?? ''}`}
        description="ده ملخص فلوسك الشهر ده."
        action={
          hasAccounts && (
            <Button
              icon={<Plus className="size-5" />}
              onClick={() => {
                record();
              }}
            >
              سجّل عملية
            </Button>
          )
        }
      />
      {!hasAccounts ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Card>
            <EmptyState
              icon={<WalletCards className="size-6" />}
              title="لسه مفيش حسابات"
              body="ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا."
            />
            <div className="flex justify-center pb-8">
              <Link to="/accounts" className="text-body-strong text-brand-600 hover:underline">
                ضيف أول حساب
              </Link>
            </div>
          </Card>
          {subscription}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <SpendingHero dashboard={data} />
            <Card className="p-6">
              <CardHeader
                title="آخر العمليات"
                action={
                  <Link
                    to="/transactions"
                    className="text-caption-medium text-brand-600 hover:underline"
                  >
                    كل العمليات
                  </Link>
                }
              />
              <div className="mt-3 -mx-3">
                {data.recent.length === 0 ? (
                  <p className="px-3 py-6 text-body text-ink-600">لسه مسجلتش عمليات الشهر ده.</p>
                ) : (
                  data.recent.map((transaction) => (
                    <TransactionRow key={transaction.id} transaction={transaction} />
                  ))
                )}
              </div>
            </Card>
          </div>
          <div className="flex flex-col gap-6">
            <Card className="grid grid-cols-2 gap-4 p-6">
              <div className="flex flex-col gap-1">
                <span className="text-caption text-ink-600">دخل الشهر</span>
                <Money
                  value={data.income.total}
                  currency={data.currency}
                  size="m"
                  className="text-brand-600"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-caption text-ink-600">كل حساباتك</span>
                <Money value={data.accounts.summary.total} currency={data.currency} size="m" />
              </div>
            </Card>
            <UpcomingCard items={data.upcoming} />
            <BudgetsCard budgets={data.budgets} />
            <DebtsCard debts={data.debts} currency={data.currency} />
            <TopCategories dashboard={data} />
            {subscription}
          </div>
        </div>
      )}
    </>
  );
}
