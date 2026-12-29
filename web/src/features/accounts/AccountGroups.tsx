import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AccountIcon } from '@/features/finance/icons';
import {
  ACCOUNT_GROUP_LABEL,
  ACCOUNT_KIND_LABEL,
  currencyLabel,
  maskedNumber,
} from '@/features/finance/labels';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalanceFormatter } from '@/features/settings/preferences';

interface AccountGroupsProps {
  accounts: Account[];
  byKind: { kind: Account['kind']; total: number }[];
  currency: string;
}

/** The phone's list: one card per kind of account, with the kind's total above it. */
export function AccountGroups({ accounts, byKind, currency }: AccountGroupsProps) {
  const { t: tr, currency: currencyName } = useTranslation();
  const balance = useBalanceFormatter();
  const groups = (Object.keys(ACCOUNT_GROUP_LABEL) as Account['kind'][])
    .map((kind) => ({ kind, items: accounts.filter((account) => account.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => {
        const total = byKind.find((entry) => entry.kind === group.kind)?.total;
        return (
          <section
            key={group.kind}
            aria-labelledby={`group-${group.kind}`}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-3 text-caption-medium text-ink-600">
              <h2 id={`group-${group.kind}`}>{tr(ACCOUNT_GROUP_LABEL[group.kind])}</h2>
              {total !== undefined && (
                <span className="tabular">
                  {balance(total)} {currencyName(currency)}
                </span>
              )}
            </div>
            <Card className="px-3 py-1">
              {group.items.map((account) => (
                <Row key={account.id} account={account} />
              ))}
            </Card>
          </section>
        );
      })}
    </div>
  );
}

function Row({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  const number = maskedNumber(account.last4);
  return (
    <Link
      to={`/accounts/${account.id}`}
      className={cn('flex items-center gap-3 py-2', account.archived && 'opacity-60')}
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
      </span>
      <span className="tabular text-body-strong">
        <span dir="ltr">{balance(account.balance, account.balance < 0)}</span>
        {account.currency !== 'EGP' && ` ${currencyLabel(account.currency)}`}
      </span>
    </Link>
  );
}
