import { Link } from 'react-router';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_KIND_LABEL, currencyLabel, maskedNumber } from '@/features/finance/labels';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';

/** The Figma AccountCard: icon, name, number and balance stacked. */
export function AccountTile({ account, className }: { account: Account; className?: string }) {
  const number = maskedNumber(account.last4);
  const caption = number ?? (account.kind === 'CASH' ? 'في المحفظة' : null);
  return (
    <Link
      to={`/accounts/${account.id}`}
      className={cn(
        'flex min-w-0 flex-col items-start gap-1.5 rounded-md border border-line-default bg-bg-surface p-3.5 transition-colors hover:border-ink-400',
        account.archived && 'opacity-60',
        className,
      )}
    >
      <AccountIcon kind={account.kind} />
      <span className="max-w-full truncate text-body-strong">{account.name}</span>
      <span dir={number ? 'ltr' : undefined} className="text-caption text-ink-600">
        {caption ?? ACCOUNT_KIND_LABEL[account.kind]}
        {account.excludeFromTotal && ' · برا الإجمالي'}
        {account.archived && ' · مؤرشف'}
      </span>
      <span className="tabular flex items-baseline gap-1 text-number-m">
        <span dir="ltr">{formatAmount(account.balance)}</span>
        {account.currency !== 'EGP' && (
          <span className="text-caption-medium text-ink-600">
            {currencyLabel(account.currency)}
          </span>
        )}
      </span>
    </Link>
  );
}
