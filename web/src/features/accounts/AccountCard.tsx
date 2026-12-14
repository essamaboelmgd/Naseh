import { Link } from 'react-router';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_KIND_LABEL, maskedNumber } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';

export function AccountCard({ account }: { account: Account }) {
  const number = maskedNumber(account.last4);
  const card = account.kind === 'CREDIT_CARD';
  const used = card && account.creditLimit ? Math.max(0, -account.balance) : 0;
  const usedShare =
    card && account.creditLimit ? Math.min(100, (used / account.creditLimit) * 100) : 0;

  return (
    <Link
      to={`/accounts/${account.id}`}
      className={cn(
        'flex flex-col gap-5 rounded-lg border p-5 transition-colors',
        card
          ? 'border-transparent bg-ink-900 text-white hover:bg-ink-900/95'
          : 'border-line-default bg-bg-surface hover:border-ink-400',
        account.archived && 'opacity-60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <AccountIcon kind={account.kind} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-body-strong">{account.name}</span>
            <span className={cn('text-caption', card ? 'text-white/70' : 'text-ink-600')}>
              {ACCOUNT_KIND_LABEL[account.kind]}
              {account.archived && ' · مؤرشف'}
            </span>
          </div>
        </div>
        {number && (
          <span
            dir="ltr"
            className={cn('text-caption tabular', card ? 'text-white/70' : 'text-ink-400')}
          >
            {number}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Money value={account.balance} currency={account.currency} size="l" />
        {card && account.creditLimit !== null && (
          <>
            <div className="h-1.5 overflow-hidden rounded-pill bg-white/15">
              <div
                className="h-full rounded-pill bg-brand-400"
                style={{ width: `${usedShare}%` }}
              />
            </div>
            <span className="text-micro text-white/70">
              مستخدم {formatAmount(used)} من {formatAmount(account.creditLimit)}
            </span>
          </>
        )}
        {account.excludeFromTotal && (
          <span className={cn('text-micro', card ? 'text-white/60' : 'text-ink-400')}>
            مش محسوب في الإجمالي
          </span>
        )}
      </div>
    </Link>
  );
}
