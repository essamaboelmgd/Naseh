import { CircleHelp, ListChecks, LogOut, Shield } from 'lucide-react';
import { useState } from 'react';
import { WelcomeTour } from '@/features/home/WelcomeTour';
import { ACCOUNT_MENU } from '@/app/nav';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import { formatPhone } from '@/lib/format';
import { Menu } from './Menu';

/** `adminLink` is true inside the app for admins and false inside the console. */
export function AccountMenu({ adminLink }: { adminLink?: boolean | undefined }) {
  const me = useMe();
  const signOut = useSignOut();
  const [tour, setTour] = useState(false);
  const user = me.data?.user;
  const switcher =
    adminLink === undefined
      ? []
      : adminLink
        ? [{ to: '/admin', label: 'الأدمن', icon: Shield }]
        : [{ to: '/', label: 'التطبيق', icon: ListChecks }];

  return (
    <>
      <Menu
        label="حسابك"
        triggerClassName="grid size-10 place-items-center rounded-full bg-brand-500 text-h3 text-white"
        trigger={user?.name?.trim().charAt(0) ?? 'ن'}
        header={
          <div className="mb-1 border-b border-line-default px-3 pt-1 pb-3">
            <p className="truncate text-body-strong">{user?.name ?? 'أهلاً'}</p>
            <p className="truncate text-caption text-ink-600" dir="ltr">
              {user?.phone ? formatPhone(user.phone) : (user?.email ?? '')}
            </p>
          </div>
        }
        items={[
          ...ACCOUNT_MENU,
          ...switcher,
          { label: 'جولة ناصح', icon: CircleHelp, onSelect: () => setTour(true) },
          { label: 'خروج', icon: LogOut, danger: true, onSelect: () => void signOut() },
        ]}
      />
      <WelcomeTour open={tour} onClose={() => setTour(false)} />
    </>
  );
}
