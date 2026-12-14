import {
  CreditCard,
  ArrowLeftRight,
  House,
  LayoutDashboard,
  ListChecks,
  WalletCards,
  ScrollText,
  Settings,
  Shield,
  Tags,
  Users,
} from 'lucide-react';
import { Link } from 'react-router';
import { AppShell, type NavItem } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { useMe } from '@/features/auth/session-hooks';
import { RecordProvider } from '@/features/transactions/RecordProvider';

const APP_NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: House, end: true },
  { to: '/transactions', label: 'العمليات', icon: ArrowLeftRight },
  { to: '/accounts', label: 'الحسابات', icon: WalletCards },
  { to: '/subscription', label: 'الاشتراك', icon: CreditCard },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'المستخدمين', icon: Users },
  { to: '/admin/plans', label: 'الخطط', icon: Tags },
  { to: '/admin/audit', label: 'السجل', icon: ScrollText },
];

export function UserShell() {
  const me = useMe();
  const isAdmin = me.data?.user.role === 'ADMIN';
  return (
    <RecordProvider>
      <AppShell
        nav={APP_NAV}
        footerLink={isAdmin ? { to: '/admin', label: 'الأدمن', icon: Shield } : undefined}
      />
    </RecordProvider>
  );
}

export function AdminShell() {
  return (
    <AppShell
      nav={ADMIN_NAV}
      footerLink={{ to: '/', label: 'التطبيق', icon: ListChecks, end: true }}
      badge={<Badge tone="info">أدمن</Badge>}
    />
  );
}

export function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <p className="tabular text-number-xl text-brand-500">404</p>
        <h1 className="text-h2">الصفحة دي مش موجودة</h1>
        <Link to="/" className="text-body-strong text-brand-600 hover:underline">
          ارجع للرئيسية
        </Link>
      </div>
    </div>
  );
}
