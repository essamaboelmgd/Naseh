import { Plus, WalletCards } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageSpinner } from '@/components/ui/Spinner';
import { useAccounts } from '@/features/finance/hooks';
import { ACCOUNT_GROUP_LABEL } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { messageFor, type Account } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { AccountCard } from './AccountCard';
import { AccountDialog } from './AccountDialog';

const KIND_BARS: Record<Account['kind'], string> = {
  BANK: 'bg-info-500',
  WALLET: 'bg-brand-500',
  CASH: 'bg-ink-400',
  SAVINGS: 'bg-warning-500',
  CREDIT_CARD: 'bg-violet-500',
};

export function AccountsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const accounts = useAccounts(showArchived);

  if (accounts.isPending) return <PageSpinner />;
  if (accounts.isError) return <ErrorNote message={messageFor(accounts.error)} />;
  const { accounts: list, summary } = accounts.data;
  const positive = summary.byKind.filter((entry) => entry.total > 0);
  const positiveTotal = positive.reduce((sum, entry) => sum + entry.total, 0);
  const groups = (Object.keys(ACCOUNT_GROUP_LABEL) as Account['kind'][])
    .map((kind) => ({ kind, items: list.filter((account) => account.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <PageHeader
        title="الحسابات"
        description="البنوك والمحافظ والكاش، وكل واحد فيه كام."
        action={
          <Button
            icon={<Plus className="size-5" />}
            onClick={() => {
              setAdding(true);
            }}
          >
            حساب جديد
          </Button>
        }
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<WalletCards className="size-6" />}
            title="ضيف أول حساب"
            body="حساب البنك اللي بييجي عليه المرتب، أو فودافون كاش، أو الكاش اللي في جيبك."
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <Card className="flex flex-col gap-5 p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-caption text-ink-600">كل فلوسك</span>
                <Money value={summary.total} currency={summary.currency} size="xl" />
                {summary.otherCurrencies.map((entry) => (
                  <Money
                    key={entry.currency}
                    value={entry.total}
                    currency={entry.currency}
                    className="text-ink-600"
                  />
                ))}
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-caption text-ink-600">من أول الشهر</span>
                <Money
                  value={summary.changeThisPeriod}
                  currency={summary.currency}
                  size="m"
                  signed
                />
              </div>
            </div>
            {positiveTotal > 0 && (
              <>
                <div className="flex h-3 gap-1 overflow-hidden rounded-pill" aria-hidden>
                  {positive.map((entry) => (
                    <div
                      key={entry.kind}
                      className={KIND_BARS[entry.kind]}
                      style={{ width: `${(entry.total / positiveTotal) * 100}%` }}
                    />
                  ))}
                </div>
                <ul className="flex flex-wrap gap-x-6 gap-y-2">
                  {positive.map((entry) => (
                    <li
                      key={entry.kind}
                      className="flex items-center gap-2 text-caption text-ink-600"
                    >
                      <span
                        className={`size-2.5 rounded-full ${KIND_BARS[entry.kind]}`}
                        aria-hidden
                      />
                      {ACCOUNT_GROUP_LABEL[entry.kind]} ·{' '}
                      {formatCount(Math.round((entry.total / positiveTotal) * 100))}٪
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          {groups.map((group) => (
            <section
              key={group.kind}
              aria-labelledby={`group-${group.kind}`}
              className="flex flex-col gap-3"
            >
              <h2 id={`group-${group.kind}`} className="text-h3">
                {ACCOUNT_GROUP_LABEL[group.kind]}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map((account) => (
                  <AccountCard key={account.id} account={account} />
                ))}
              </div>
            </section>
          ))}

          <label className="flex items-center gap-3 self-start text-caption text-ink-600">
            <input
              type="checkbox"
              className="size-4 accent-brand-500"
              checked={showArchived}
              onChange={(event) => {
                setShowArchived(event.target.checked);
              }}
            />
            اعرض الحسابات المؤرشفة
          </label>
        </div>
      )}

      {adding && (
        <AccountDialog
          open
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}
