import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_KIND_LABEL, maskedNumber } from '@/features/finance/labels';
import type { Account } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalanceFormatter } from '@/features/settings/preferences';

/** The Figma AccountCard: icon, name, number and balance stacked. */
export function AccountTile({ account, className }: { account: Account; className?: string }) {
  const { t: tr, currency: currencyName } = useTranslation();
  const number = maskedNumber(account.last4);
  const balance = useBalanceFormatter();
  const caption = number ?? (account.kind === 'CASH' ? tr('في المحفظة') : null);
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
        {caption ?? tr(ACCOUNT_KIND_LABEL[account.kind])}
        {account.excludeFromTotal && ` · ${tr('برا الإجمالي')}`}
        {account.archived && ` · ${tr('مؤرشف')}`}
      </span>
      <span className="tabular flex min-w-0 max-w-full items-baseline gap-1 text-number-m">
        <span dir="ltr" className="min-w-0 max-w-full truncate">
          {balance(account.balance)}
        </span>
        {account.currency !== 'EGP' && (
          <span className="text-caption-medium text-ink-600">{currencyName(account.currency)}</span>
        )}
      </span>
    </Link>
  );
}
