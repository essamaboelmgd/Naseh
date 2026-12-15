import { Ellipsis, LogOut, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { useMe, useSignOut } from '@/features/auth/session-hooks';
import { cn } from '@/lib/cn';
import { formatPhone } from '@/lib/format';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Moves to the "المزيد" tab on small screens. */
  secondary?: boolean;
}

interface AppShellProps {
  nav: readonly NavItem[];
  footerLink?: NavItem | undefined;
  badge?: ReactNode;
}

export function AppShell({ nav, footerLink, badge }: AppShellProps) {
  const me = useMe();
  const signOut = useSignOut();
  const user = me.data?.user;
  const { pathname } = useLocation();
  const secondary = nav.filter((item) => item.secondary);
  const barItems = [
    ...nav.filter((item) => !item.secondary),
    ...(secondary.length ? [] : footerLink ? [footerLink] : []),
  ];
  const moreActive = pathname === '/more' || secondary.some((item) => pathname.startsWith(item.to));
  const initial = user?.name?.trim().charAt(0) ?? 'ن';

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)] print:block">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-e border-line-default bg-bg-surface px-4 py-6 lg:flex print:hidden">
        <div className="flex items-center justify-between px-3">
          <Logo />
          {badge}
        </div>
        <nav aria-label="القائمة الرئيسية" className="flex flex-col gap-1">
          {nav.map((item) => (
            <SideLink key={item.to} item={item} />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-1">
          {footerLink && <SideLink item={footerLink} />}
          <div className="mt-3 flex items-center gap-3 rounded-md bg-bg-soft p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 text-body-strong text-white">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-strong">{user?.name ?? 'أهلاً'}</p>
              <p className="truncate text-micro text-ink-600" dir="ltr">
                {user?.phone ? formatPhone(user.phone) : (user?.email ?? '')}
              </p>
            </div>
            <button
              type="button"
              aria-label="خروج"
              onClick={() => void signOut()}
              className="grid size-9 place-items-center rounded-full text-ink-600 hover:bg-bg-surface hover:text-danger-500"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line-default bg-bg-canvas/90 px-5 py-3 backdrop-blur lg:hidden print:hidden">
          <Logo className="[&_svg]:size-8" />
          {badge}
        </header>
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-6 lg:px-10 lg:py-10 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="القائمة"
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line-default bg-bg-surface px-2 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        {barItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end ?? false}
            className={({ isActive }) =>
              cn(
                'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-micro transition-colors',
                isActive ? 'text-ink-900' : 'text-ink-400',
              )
            }
          >
            <item.icon className="size-5" aria-hidden />
            {item.label}
          </NavLink>
        ))}
        {secondary.length > 0 && (
          <NavLink
            to="/more"
            className={cn(
              'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-micro transition-colors',
              moreActive ? 'text-ink-900' : 'text-ink-400',
            )}
          >
            <Ellipsis className="size-5" aria-hidden />
            المزيد
          </NavLink>
        )}
      </nav>
    </div>
  );
}

function SideLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end ?? false}
      className={({ isActive }) =>
        cn(
          'flex h-11 items-center gap-3 rounded-sm px-3 text-body-strong transition-colors',
          isActive ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-bg-soft hover:text-ink-900',
        )
      }
    >
      <item.icon className="size-5" aria-hidden />
      {item.label}
    </NavLink>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-h1">{title}</h1>
        {description && <p className="text-body text-ink-600">{description}</p>}
      </div>
      {action}
    </div>
  );
}
