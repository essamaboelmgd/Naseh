import { WalletCards } from 'lucide-react';
import { PageHeader } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { SubscriptionCard } from '@/features/subscription/SubscriptionCard';

function greeting(hour: number) {
  if (hour < 12) return 'صباح الخير';
  if (hour < 18) return 'نهارك سعيد';
  return 'مساء الخير';
}

export function HomePage() {
  const me = useMe();
  if (!me.data) return <PageSpinner />;
  const { user, subscription } = me.data;

  return (
    <>
      <PageHeader
        title={`${greeting(new Date().getHours())}، ${user.name ?? ''}`}
        description="ده ملخص فلوسك."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <EmptyState
            icon={<WalletCards className="size-6" />}
            title="لسه مفيش حسابات"
            body="ضيف حساب البنك أو المحفظة أو الكاش، وكل مصروف هيتسجل عليه ويظهر هنا."
          />
        </Card>
        <SubscriptionCard subscription={subscription} compact />
      </div>
    </>
  );
}
