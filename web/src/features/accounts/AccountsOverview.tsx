import type { useAccounts } from '@/features/finance/hooks';
import { AccountGroups } from './AccountGroups';
import { AccountsHero } from './AccountsHero';
import { BalanceHistorySoon } from './BalanceHistorySoon';
import { TransfersPanel } from './TransfersPanel';

interface AccountsOverviewProps {
  data: NonNullable<ReturnType<typeof useAccounts>['data']>;
  desktop: boolean;
}

export function AccountsOverview({ data }: AccountsOverviewProps) {
  const { accounts, summary } = data;
  return (
    <div className="flex flex-col gap-5">
      <AccountsHero summary={summary} count={accounts.length} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <AccountGroups accounts={accounts} byKind={summary.byKind} currency={summary.currency} />
        <div className="flex min-w-0 flex-col gap-5">
          <TransfersPanel />
          <BalanceHistorySoon />
        </div>
      </div>
    </div>
  );
}
