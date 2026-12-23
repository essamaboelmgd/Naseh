import { CircleHelp, ListChecks, LogOut, Shield } from 'lucide-react';
import { useState } from 'react';
import { WelcomeTour } from '@/features/home/WelcomeTour';
import { ACCOUNT_MENU } from '@/app/nav';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import { formatPhone } from '@/lib/format';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Menu } from './Menu';

/** `adminLink` is true inside the app for admins and false inside the console. */
export function AccountMenu({
  adminLink,
  card = false,
}: {
  adminLink?: boolean | undefined;
  card?: boolean;
}) {
  const me = useMe();
  const signOut = useSignOut();
  const { t } = useTranslation();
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
        placement="above"
        triggerClassName={
          card
            ? 'flex min-h-14 w-full items-center gap-3 rounded-sm bg-bg-soft px-3 text-start hover:bg-brand-50'
            : 'grid size-10 place-items-center rounded-full bg-brand-500 text-h3 text-white'
        }
        trigger={
          card ? (
            <>
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-500 text-white">
                {user?.name?.trim().charAt(0) ?? 'ن'}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-body-strong">{user?.name ?? t('أهلاً')}</span>
                <span className="block text-caption text-ink-600">
                  {me.data?.subscription ? t(PLAN_NAMES[me.data.subscription.planCode]) : ''}
                </span>
              </span>
            </>
          ) : (
            (user?.name?.trim().charAt(0) ?? 'ن')
          )
        }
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
