import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { AccountTile } from '@/features/accounts/AccountTile';
import type { Account } from '@/lib/api/client';
import { SectionHeader } from './SectionHeader';

const SHOWN = 4;

export function AccountsStrip({ accounts }: { accounts: Account[] }) {
  return (
    <Card className="flex min-w-0 flex-col gap-3.5 max-lg:border-0 max-lg:bg-transparent lg:p-5">
      <SectionHeader
        title="حساباتك"
        action={
          <Link to="/accounts">
            <span className="lg:hidden">عرض الكل</span>
            <span className="max-lg:hidden">إدارة الحسابات</span>
          </Link>
        }
      />
      <div className="flex gap-3 overflow-x-auto max-lg:-mx-5 max-lg:px-5 lg:grid lg:grid-cols-4">
        {accounts.slice(0, SHOWN).map((account) => (
          <AccountTile key={account.id} account={account} className="max-lg:w-40 max-lg:shrink-0" />
        ))}
      </div>
    </Card>
  );
}
