import { useTranslation } from '@/lib/i18n/useTranslation';
import { Plus } from 'lucide-react';
import type { useAccounts } from '@/features/finance/hooks';
import { AccountCard } from './AccountCard';
import { AccountGroups } from './AccountGroups';
import { AccountsHero } from './AccountsHero';
import { BalanceHistorySoon } from './BalanceHistorySoon';
import { TransfersPanel } from './TransfersPanel';

interface AccountsOverviewProps {
  data: NonNullable<ReturnType<typeof useAccounts>['data']>;
  desktop: boolean;
  onAdd: () => void;
}

export function AccountsOverview({ data, desktop, onAdd }: AccountsOverviewProps) {
  const { t: tr } = useTranslation();
  const { accounts, summary } = data;
  return (
    <div className="flex flex-col gap-5">
      <AccountsHero summary={summary} count={accounts.length} onAdd={onAdd} />
      {desktop ? (
        <div className="grid grid-cols-2 gap-5">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
          <button
            type="button"
            onClick={onAdd}
            className="flex h-[108px] flex-col items-center justify-center gap-2 self-center rounded-md border-[1.5px] border-dashed border-ink-400 hover:bg-bg-surface"
          >
            <Plus className="size-5" aria-hidden />
            <span className="text-body-strong">{tr('ضيف حساب أو محفظة')}</span>
          </button>
        </div>
      ) : (
        <AccountGroups accounts={accounts} byKind={summary.byKind} currency={summary.currency} />
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_455px]">
        <BalanceHistorySoon />
        <div className="self-start max-xl:self-stretch">
          <TransfersPanel />
        </div>
      </div>
    </div>
  );
}
