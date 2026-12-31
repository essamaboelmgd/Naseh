import {
  CircleHelp,
  Crown,
  ListChecks,
  Menu as MenuIcon,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Settings,
  Shield,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Link,
  NavigationType,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { useStartTour } from '@/features/tour/tour-context';
import { AccountCard } from './AccountCard';
import { isActive, type NavMatch } from './nav-match';

export interface NavItem extends NavMatch {
  label: string;
  icon: LucideIcon;
  premium?: boolean;
}
export interface NavGroup {
  label?: string;
  items: readonly NavItem[];
}
export type BottomItem = NavItem;

interface AppShellProps {
  nav: readonly NavGroup[];
  bottomNav: readonly BottomItem[];
  onRecord?: () => void;
  /** True inside the app for admins and false inside the console. */
  adminLink?: boolean;
  badge?: ReactNode;
}

const circle =
  'grid size-11 shrink-0 place-items-center rounded-sm border border-line-default bg-bg-surface text-ink-900 hover:bg-bg-soft';
const rowClass =
  'flex min-h-11 items-center gap-3 rounded-sm px-3 text-body-strong transition-colors';
const idleRow = 'text-ink-600 hover:bg-bg-soft hover:text-ink-900';
const positions = new Map<string, number>();
const storageKey = 'naseh.sidebar.collapsed';
const ACCOUNT_ITEMS: readonly NavItem[] = [
  { to: '/subscription', label: 'الاشتراك', icon: Crown },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];
const TO_ADMIN: NavItem = { to: '/admin', label: 'الأدمن', icon: Shield };
const TO_APP: NavItem = { to: '/', label: 'التطبيق', icon: ListChecks };
const otherTitles = [
  { to: '/settings', label: 'الإعدادات' },
  { to: '/notifications', label: 'الإشعارات' },
  { to: '/subscription', label: 'الاشتراك' },
  { to: '/drafts', label: 'المسودات' },
  { to: '/categories', label: 'الفئات' },
  { to: '/more', label: 'المزيد' },
  { to: '/export', label: 'تصدير البيانات' },
] as const;

export function AppShell({ nav, bottomNav, onRecord, adminLink, badge }: AppShellProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(storageKey) === 'true');
  const [drawerKey, setDrawerKey] = useState<string | null>(null);
  const startTour = useStartTour();
  const drawerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const path = location.pathname;
  const drawer = drawerKey === location.key;
  const setDrawer = (open: boolean) => setDrawerKey(open ? location.key : null);
  const items = nav.flatMap((group) => group.items);
  const current = items.find((item) => isActive(item, path));
  const title =
    current?.label ??
    otherTitles.find((item) => isActive(item, path))?.label ??
    (path.startsWith('/admin') ? 'الإدارة' : 'ناصح');
  usePrivatePage(t(title));
  const inConsole = adminLink === false;
  const account: NavGroup = {
    label: 'الحساب',
    items: inConsole ? [TO_APP] : [...ACCOUNT_ITEMS, ...(adminLink ? [TO_ADMIN] : [])],
  };
  const half = onRecord ? Math.ceil(bottomNav.length / 2) : bottomNav.length;

  useEffect(() => {
    window.scrollTo(
      0,
      navigationType === NavigationType.Pop ? (positions.get(location.key) ?? 0) : 0,
    );
    return () => {
      positions.set(location.key, window.scrollY);
    };
  }, [location.key, navigationType]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        void navigate('/transactions', { state: { search: true } });
      }
    };
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [navigate]);

  useEffect(() => {
    if (!drawer) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector<HTMLElement>('a, button')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerKey(null);
        menuRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;
      const focusable = [...drawerRef.current.querySelectorAll<HTMLElement>('a, button')].filter(
        (element) => !element.hasAttribute('disabled'),
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first && last) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last && first) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [drawer]);

  const toggle = () => {
    setCollapsed((value) => {
      localStorage.setItem(storageKey, String(!value));
      return !value;
    });
  };

  const navigation = (compact: boolean, mobile = false) => (
    <>
      <div
        className={cn(
          'flex h-20 items-center border-b border-line-default px-4',
          compact ? 'justify-center' : 'justify-between',
        )}
      >
        {!compact && (
          <Link to="/" aria-label={t('ناصح')} className="flex items-center gap-2 text-h2">
            <Logo />
            {badge}
          </Link>
        )}
        {!mobile && (
          <button
            type="button"
            className={circle}
            onClick={toggle}
            aria-label={t(compact ? 'وسّع القائمة' : 'اطوي القائمة')}
            aria-expanded={!compact}
          >
            {compact ? (
              <PanelRightOpen className="size-5" />
            ) : (
              <PanelRightClose className="size-5" />
            )}
          </button>
        )}
        {mobile && (
          <button
            type="button"
            className={circle}
            onClick={() => setDrawer(false)}
            aria-label={t('اقفل القائمة')}
          >
            <PanelRightClose className="size-5" />
          </button>
        )}
      </div>
      <nav
        aria-label={t('القائمة الرئيسية')}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-color:var(--color-line-default)_transparent] [scrollbar-width:thin]"
      >
        {[...nav, account].map((group, index) => (
          <div key={group.label ?? index} className="mb-4">
            {group.label && !compact && (
              <p className="px-3 pb-2 pt-2 text-micro text-ink-400">{t(group.label)}</p>
            )}
            {group.label && compact && <div className="mx-2 my-3 border-t border-line-default" />}
            <div className="space-y-1">
              {group.items.map((item) => (
                <SidebarLink key={item.to} item={item} path={path} compact={compact} />
              ))}
              {group === account && !inConsole && (
                <button
                  type="button"
                  aria-label={t('جولة ناصح')}
                  title={compact ? t('جولة ناصح') : undefined}
                  data-tour-return={mobile ? undefined : 'sidebar'}
                  onClick={() => {
                    setDrawer(false);
                    startTour(mobile ? 'menu' : 'sidebar');
                  }}
                  className={cn(
                    rowClass,
                    idleRow,
                    'w-full text-start',
                    compact && 'justify-center px-0',
                  )}
                >
                  <CircleHelp className="size-5 shrink-0" aria-hidden />
                  {!compact && t('جولة ناصح')}
                </button>
              )}
            </div>
          </div>
        ))}
      </nav>
      <div className="shrink-0 border-t border-line-default p-3">
        <AccountCard compact={compact} />
      </div>
    </>
  );

  return (
    <div className="flex min-h-dvh min-w-0 pb-28 md:pb-0">
      <aside
        className={cn(
          'sticky top-0 z-20 hidden h-dvh w-[76px] shrink-0 flex-col border-e border-line-default bg-bg-surface md:flex print:hidden',
          !collapsed && 'xl:w-[272px]',
        )}
      >
        <div className={cn('flex min-h-0 flex-1 flex-col', !collapsed && 'xl:hidden')}>
          {navigation(true)}
        </div>
        {!collapsed && (
          <div className="hidden min-h-0 flex-1 flex-col xl:flex">{navigation(false)}</div>
        )}
      </aside>
      <div className="min-w-0 flex-1 overflow-x-clip">
        <header className="mx-auto flex w-full max-w-[1264px] items-center justify-between gap-3 px-4 pb-2 pt-5 md:px-6 md:pt-8 xl:px-8 print:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuRef}
              type="button"
              data-tour-return="menu"
              className={cn(circle, 'md:hidden')}
              aria-label={t('القائمة')}
              aria-expanded={drawer}
              onClick={() => setDrawer(true)}
            >
              <MenuIcon className="size-5" />
            </button>
            <h1 className="truncate text-h3 font-bold md:text-h1">{t(title)}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/transactions"
              state={{ search: true }}
              aria-label={t('دوّر على أي حاجة')}
              className={cn(circle, 'md:hidden')}
            >
              <Search className="size-5" />
            </Link>
            <Link
              to="/transactions"
              state={{ search: true }}
              className="hidden h-11 w-[min(24vw,280px)] items-center gap-2 rounded-sm border border-line-default bg-bg-surface px-3 text-caption text-ink-400 md:flex"
            >
              <Search className="size-4" />
              <span className="min-w-0 flex-1 truncate">{t('دوّر على أي حاجة')}</span>
              <kbd className="rounded border border-line-default px-1">Ctrl K</kbd>
            </Link>
            {onRecord && <NotificationBell className={circle} />}
            {onRecord && (
              <button
                type="button"
                data-tour="record"
                onClick={onRecord}
                className="hidden min-h-11 items-center gap-2 rounded-sm bg-ink-900 px-4 text-body-strong text-white md:flex"
              >
                <Plus className="size-5" />
                {t('سجّل عملية')}
              </button>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1264px] min-w-0 px-4 pb-8 pt-3 md:px-6 md:pt-5 xl:px-8 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden print:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-ink-900/45"
            aria-label={t('اقفل القائمة')}
            onClick={() => setDrawer(false)}
          />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('القائمة الرئيسية')}
            className="absolute inset-y-0 start-0 flex h-dvh w-[min(272px,85vw)] flex-col border-e border-line-default bg-bg-surface shadow-float"
          >
            {navigation(false, true)}
          </aside>
        </div>
      )}
      <nav
        data-tour-bar
        aria-label={t('القائمة')}
        className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 mx-auto flex h-[68px] max-w-[420px] items-center rounded-pill border border-line-default bg-bg-surface px-2 shadow-float md:hidden print:hidden"
      >
        {bottomNav.slice(0, half).map((item) => (
          <BottomLink key={item.to} item={item} path={path} />
        ))}
        {onRecord && (
          <div className="flex flex-1 justify-center">
            <button
              type="button"
              data-tour="record"
              aria-label={t('سجّل عملية')}
              onClick={onRecord}
              className="grid size-[50px] place-items-center rounded-full bg-ink-900 text-white"
            >
              <Plus className="size-6" />
            </button>
          </div>
        )}
        {bottomNav.slice(half).map((item) => (
          <BottomLink key={item.to} item={item} path={path} />
        ))}
      </nav>
    </div>
  );
}

function SidebarLink({ item, path, compact }: { item: NavItem; path: string; compact: boolean }) {
  const { t } = useTranslation();
  const active = isActive(item, path);
  return (
    <Link
      to={item.to}
      title={compact ? t(item.label) : undefined}
      aria-label={t(item.label)}
      aria-current={active ? (path === item.to ? 'page' : 'location') : undefined}
      className={cn(
        rowClass,
        compact && 'justify-center px-0',
        active ? 'bg-brand-50 font-bold text-brand-600' : idleRow,
      )}
    >
      <item.icon className="size-5 shrink-0" aria-hidden />
      {!compact && <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>}
      {!compact && item.premium && (
        <span className="rounded-pill bg-brand-50 px-2 py-0.5 text-micro text-brand-600">
          {t('بريميوم')}
        </span>
      )}
    </Link>
  );
}

function BottomLink({ item, path }: { item: BottomItem; path: string }) {
  const { t } = useTranslation();
  const active = isActive(item, path);
  return (
    <Link
      to={item.to}
      aria-current={active ? (path === item.to ? 'page' : 'location') : undefined}
      className={cn(
        'flex h-full flex-1 flex-col items-center justify-center gap-1 text-micro whitespace-nowrap',
        active ? 'font-semibold text-brand-600' : 'text-ink-600',
      )}
    >
      <item.icon className="size-6" aria-hidden />
      {t(item.label)}
    </Link>
  );
}
