import { ChevronLeft, LogOut, PiggyBank, Shield, HandCoins } from 'lucide-react';
import { Link } from 'react-router';
import { ACCOUNT_MENU } from '@/app/nav';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { useMe, useSignOut } from '@/features/auth/session-hooks';

/** The phone's way to everything without a tab, opened from the avatar on the home screen. */
export function MorePage() {
  const me = useMe();
  const signOut = useSignOut();
  const links = [
    { to: '/budgets', label: 'الميزانيات', icon: PiggyBank },
    { to: '/debts', label: 'الديون', icon: HandCoins },
    ...ACCOUNT_MENU.flatMap((item) => (item.to ? [{ ...item, to: item.to }] : [])),
    ...(me.data?.user.role === 'ADMIN' ? [{ to: '/admin', label: 'الأدمن', icon: Shield }] : []),
  ];
  return (
    <>
      <PageHeader title="المزيد" />
      <Card className="flex flex-col divide-y divide-line-default">
        {links.map((item) => (
          <Link key={item.to} to={item.to} className="flex h-14 items-center gap-3 px-5">
            <item.icon className="size-5 text-ink-600" aria-hidden />
            <span className="flex-1 text-body-strong">{item.label}</span>
            <ChevronLeft className="size-4 text-ink-400" aria-hidden />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex h-14 items-center gap-3 px-5 text-start text-danger-500"
        >
          <LogOut className="size-5" aria-hidden />
          <span className="text-body-strong">خروج</span>
        </button>
      </Card>
    </>
  );
}
