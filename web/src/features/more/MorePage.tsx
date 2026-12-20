import { useTranslation } from '@/lib/i18n/useTranslation';
import { CircleHelp, LogOut, PiggyBank, Shield, HandCoins } from 'lucide-react';
import { useState } from 'react';
import { WelcomeTour } from '@/features/home/WelcomeTour';
import { ACCOUNT_MENU } from '@/app/nav';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { MenuRow } from '@/components/ui/MenuRow';
import { useMe, useSignOut } from '@/features/auth/session-hooks';

/** The phone's way to everything without a tab, opened from the avatar on the home screen. */
export function MorePage() {
  const { t: tr } = useTranslation();
  const me = useMe();
  const signOut = useSignOut();
  const [tour, setTour] = useState(false);
  const links = [
    { to: '/budgets', label: 'الميزانيات', icon: PiggyBank },
    { to: '/debts', label: 'الديون', icon: HandCoins },
    ...ACCOUNT_MENU.flatMap((item) => (item.to ? [{ ...item, to: item.to }] : [])),
    ...(me.data?.user.role === 'ADMIN' ? [{ to: '/admin', label: 'الأدمن', icon: Shield }] : []),
  ];
  return (
    <>
      <PageHeader title={tr('المزيد')} />
      <Card className="flex flex-col divide-y divide-line-default overflow-hidden lg:max-w-xl">
        {links.map((item) => (
          <MenuRow key={item.to} to={item.to} label={tr(item.label)} icon={item.icon} />
        ))}
        <button
          type="button"
          onClick={() => setTour(true)}
          className="flex h-16 items-center gap-3 px-5 text-start hover:bg-bg-soft"
        >
          <span className="grid size-10 place-items-center rounded-full bg-bg-soft">
            <CircleHelp className="size-5" aria-hidden />
          </span>
          <span className="text-body-strong">{tr('جولة ناصح')}</span>
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex h-16 items-center gap-3 px-5 text-start text-danger-500 hover:bg-danger-50"
        >
          <span className="grid size-10 place-items-center rounded-full bg-danger-50">
            <LogOut className="size-5" aria-hidden />
          </span>
          <span className="text-body-strong">{tr('خروج')}</span>
        </button>
      </Card>
      <WelcomeTour open={tour} onClose={() => setTour(false)} />
    </>
  );
}
