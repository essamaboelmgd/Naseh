import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_GROUP_LABEL, ACCOUNT_KIND_LABEL, maskedNumber } from '@/features/finance/labels';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { Money } from '@/features/finance/Money';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import { creditUsedText } from './credit-used-text';

interface AccountGroupsProps {
  accounts: Account[];
  byKind: { kind: Account['kind']; total: number }[];
  currency: string;
}

/** The accounts by kind; a kind with more than one account shows its total. */
export function AccountGroups({ accounts, byKind, currency }: AccountGroupsProps) {
  const { t: tr } = useTranslation();
  const groups = (Object.keys(ACCOUNT_GROUP_LABEL) as Account['kind'][])
    .map((kind) => ({ kind, items: accounts.filter((account) => account.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <Card className="flex flex-col divide-y divide-line-default px-3">
      {groups.map((group) => {
        const total = byKind.find((entry) => entry.kind === group.kind)?.total;
        return (
          <section
            key={group.kind}
            aria-labelledby={`group-${group.kind}`}
            className="min-w-0 py-2"
          >
            <div className="flex items-center justify-between gap-3 px-2 py-2 text-caption-medium text-ink-600">
              <h2 id={`group-${group.kind}`}>{tr(ACCOUNT_GROUP_LABEL[group.kind])}</h2>
              {total !== undefined && group.items.length > 1 && (
                <Money value={total} currency={currency} privateBalance />
              )}
            </div>
            {group.items.map((account) => (
              <Row key={account.id} account={account} />
            ))}
          </section>
        );
      })}
    </Card>
  );
}

function Row({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  const number = maskedNumber(account.last4);
  const owed = Math.max(0, -account.balance);
  const used = account.creditLimit ? Math.min(100, (owed / account.creditLimit) * 100) : 0;
  return (
    <Link
      to={`/accounts/${account.id}`}
      className={cn(
        'flex min-h-[60px] items-center gap-3 rounded-sm px-2 py-2 hover:bg-bg-soft',
        account.archived && 'opacity-60',
      )}
    >
      <AccountIcon kind={account.kind} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body-strong">{account.name}</span>
        <span className="truncate text-caption text-ink-600">
          {number ? (
            <bdi dir="ltr">{number}</bdi>
          ) : account.kind === 'CASH' ? (
            tr('في المحفظة')
          ) : (
            tr(ACCOUNT_KIND_LABEL[account.kind])
          )}
          {account.excludeFromTotal && <> · {tr('برا الإجمالي')}</>}
          {account.archived && <> · {tr('مؤرشف')}</>}
        </span>
        {account.kind === 'CREDIT_CARD' && (
          <>
            <span className="text-caption text-ink-600">
              {creditUsedText(owed, account.creditLimit, balance)}
            </span>
            {account.creditLimit !== null && !hidden && (
              <span className="h-1.5 overflow-hidden rounded-pill bg-bg-soft">
                <span
                  className="block h-full rounded-pill bg-brand-500"
                  style={{ width: `${used}%` }}
                />
              </span>
            )}
          </>
        )}
      </span>
      <Money
        value={account.balance}
        currency={account.currency}
        privateBalance
        className={cn('shrink-0', account.balance < 0 && 'text-danger-600')}
      />
    </Link>
  );
}
