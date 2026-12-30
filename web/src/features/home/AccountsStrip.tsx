import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AccountIcon } from '@/features/finance/icons';
import { ACCOUNT_KIND_LABEL, maskedNumber } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import type { Account, Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { SectionHeader } from './SectionHeader';

const SHOWN = 5;

interface AccountsStripProps {
  accounts: Account[];
  summary: Dashboard['accounts']['summary'];
}

/** What the person has, then where it is: a total over one row per account. */
export function AccountsStrip({ accounts, summary }: AccountsStripProps) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col pt-5 pb-2">
      <SectionHeader
        className="px-5"
        title={tr('حساباتك')}
        action={<Link to="/accounts">{tr('إدارة الحسابات')}</Link>}
      />
      <div className="flex flex-col gap-0.5 px-5 pt-3 pb-4">
        <span className="text-caption text-ink-600">{tr('إجمالي رصيدك')}</span>
        <Money value={summary.total} currency={summary.currency} size="l" privateBalance />
      </div>
      <ul className="border-t border-line-default px-2 pt-2">
        {accounts.slice(0, SHOWN).map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
      </ul>
      {accounts.length > SHOWN && (
        <Link
          to="/accounts"
          className="mx-2 flex min-h-11 items-center justify-center rounded-sm text-caption-medium text-brand-600 hover:bg-bg-soft"
        >
          {tr('شوف كل الحسابات')}
        </Link>
      )}
    </Card>
  );
}

function AccountRow({ account }: { account: Account }) {
  const { t: tr } = useTranslation();
  const number = maskedNumber(account.last4);
  return (
    <li>
      <Link
        to={`/accounts/${account.id}`}
        className="flex min-h-[60px] items-center gap-3 rounded-sm px-3 py-2 transition-colors hover:bg-bg-soft"
      >
        <AccountIcon kind={account.kind} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body-strong">{account.name}</span>
          <span className="truncate text-caption text-ink-600">
            {tr(ACCOUNT_KIND_LABEL[account.kind])}
            {number && (
              <>
                {' · '}
                <bdi dir="ltr">{number}</bdi>
              </>
            )}
            {account.excludeFromTotal && ` · ${tr('برا الإجمالي')}`}
          </span>
        </span>
        <Money
          value={account.balance}
          currency={account.currency}
          privateBalance
          className={cn('shrink-0', account.balance < 0 && 'text-danger-600')}
        />
      </Link>
    </li>
  );
}
