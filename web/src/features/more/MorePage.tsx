import { ChevronLeft, LogOut, Shield } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { APP_NAV } from '@/app/nav';
import { useMe, useSignOut } from '@/features/auth/session-hooks';

/** What does not fit in the phone's bottom bar. */
export function MorePage() {
  const me = useMe();
  const signOut = useSignOut();
  const links = [
    ...APP_NAV.filter((item) => item.secondary),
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
