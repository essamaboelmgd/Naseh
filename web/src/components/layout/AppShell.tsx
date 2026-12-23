import { Ellipsis, Plus, Search, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/cn';
import { AccountMenu } from './AccountMenu';
import { isActive, type NavMatch } from './nav-match';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface NavItem extends NavMatch {
  label: string;
}

export interface BottomItem extends NavItem {
  icon: LucideIcon;
}

interface AppShellProps {
  nav: readonly NavItem[];
  bottomNav: readonly BottomItem[];
  /** Puts the record button in the middle of the phone bar. */
  onRecord?: () => void;
  adminLink?: boolean;
  badge?: ReactNode;
}

const circle =
  'grid size-10 place-items-center rounded-full border border-line-default bg-bg-surface text-ink-900 hover:bg-bg-soft';

export function AppShell({ nav, bottomNav, onRecord, adminLink, badge }: AppShellProps) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const half = onRecord ? Math.ceil(bottomNav.length / 2) : bottomNav.length;

  return (
    <div className="flex min-h-dvh flex-col pb-28 lg:pb-0">
      <header className="hidden items-center justify-between gap-4 px-8 py-4 lg:flex print:hidden">
        <div className="flex w-52 items-center gap-3">
          <Link to="/" aria-label={t('ناصح')}>
            <Logo />
          </Link>
          {badge}
        </div>
        <nav
          aria-label={t('القائمة الرئيسية')}
          className="flex items-center gap-1 rounded-pill border border-line-default bg-bg-surface p-1"
        >
          {nav.map((item) => {
            const active = isActive(item, pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? (pathname === item.to ? 'page' : 'location') : undefined}
                className={cn(
                  'flex h-[37px] items-center rounded-pill px-4 whitespace-nowrap transition-colors',
                  active
                    ? 'bg-ink-900 text-body-strong text-white'
                    : 'text-caption-medium text-ink-600 hover:text-ink-900',
                )}
              >
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="flex w-52 items-center justify-end gap-2.5">
          <Link
            to="/transactions"
            state={{ search: true }}
            aria-label={t('دوّر')}
            className={circle}
          >
            <Search className="size-5" aria-hidden />
          </Link>
          {onRecord && <NotificationBell className={circle} />}
          <AccountMenu adminLink={adminLink} />
        </div>
      </header>

      {pathname !== '/' && (
        <header className="flex items-center justify-between px-5 pt-4 lg:hidden print:hidden">
          <Link to="/" aria-label={t('الرئيسية')}>
            <Logo />
          </Link>
          {pathname !== '/more' && (
            <Link to="/more" aria-label={t('المزيد')} className={circle}>
              <Ellipsis className="size-5" aria-hidden />
            </Link>
          )}
        </header>
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 pt-5 lg:px-8 lg:pb-10 print:max-w-none print:p-0">
        <Outlet />
      </main>

      <nav
        aria-label={t('القائمة')}
        className="fixed inset-x-[18px] bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 mx-auto flex h-[68px] max-w-[420px] items-center rounded-pill border border-line-default bg-bg-surface px-2 shadow-float lg:hidden print:hidden"
      >
        {bottomNav.slice(0, half).map((item) => (
          <BottomLink
            key={item.to}
            item={item}
            active={isActive(item, pathname)}
            exact={item.to === pathname}
          />
        ))}
        {onRecord && (
          <div className="flex flex-1 justify-center">
            <button
              type="button"
              aria-label={t('سجّل عملية')}
              onClick={onRecord}
              className="grid size-[50px] place-items-center rounded-full bg-ink-900 text-white"
            >
              <Plus className="size-6" aria-hidden />
            </button>
          </div>
        )}
        {bottomNav.slice(half).map((item) => (
          <BottomLink
            key={item.to}
            item={item}
            active={isActive(item, pathname)}
            exact={item.to === pathname}
          />
        ))}
      </nav>
    </div>
  );
}

function BottomLink({
  item,
  active,
  exact,
}: {
  item: BottomItem;
  active: boolean;
  exact: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to={item.to}
      aria-current={active ? (exact ? 'page' : 'location') : undefined}
      className={cn(
        'flex h-full flex-1 flex-col items-center justify-center gap-1 text-micro whitespace-nowrap',
        active ? 'font-semibold text-ink-900' : 'text-ink-600',
      )}
    >
      <item.icon className="size-6" aria-hidden />
      {t(item.label)}
    </Link>
  );
}
