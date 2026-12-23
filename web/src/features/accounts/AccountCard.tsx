import { CreditCard } from 'lucide-react';
import { Link } from 'react-router';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import { AccountTile } from './AccountTile';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function AccountCard({ account }: { account: Account }) {
  return account.kind === 'CREDIT_CARD' ? (
    <CreditTile account={account} />
  ) : (
    <AccountTile account={account} />
  );
}

/** The dark card: what is owed against the limit. */
function CreditTile({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  const owed = Math.max(0, -account.balance);
  const share = account.creditLimit ? Math.min(100, (owed / account.creditLimit) * 100) : 0;
  return (
    <Link
      to={`/accounts/${account.id}`}
      className={cn(
        'flex min-w-0 flex-col gap-2 self-center rounded-md bg-ink-900 p-[18px] text-white',
        account.archived && 'opacity-60',
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="truncate text-body-strong">{account.name}</span>
        <CreditCard className="size-5 shrink-0" aria-hidden />
      </span>
      <span className="text-caption text-ink-400">
        {account.creditLimit === null
          ? `${tr('مستخدم')} ${balance(owed)}`
          : `${tr('مستخدم')} ${balance(owed)} ${tr('من')} ${balance(account.creditLimit)}`}
        {account.archived && ` · ${tr('مؤرشف')}`}
      </span>
      {account.creditLimit !== null && !hidden && (
        <span className="flex h-1.5 overflow-hidden rounded-pill bg-ink-800">
          <span className="rounded-pill bg-brand-400" style={{ width: `${share}%` }} />
        </span>
      )}
    </Link>
  );
}
