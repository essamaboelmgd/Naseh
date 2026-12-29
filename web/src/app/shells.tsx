import {
  ChartNoAxesCombined,
  Hourglass,
  Landmark,
  LayoutDashboard,
  ScrollText,
  Tags,
  Users,
} from 'lucide-react';
import { Link } from 'react-router';
import { AppShell, type BottomItem } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { useMe } from '@/features/auth/session-hooks';
import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { RecordProvider } from '@/features/transactions/RecordProvider';
import { useRecord } from '@/features/transactions/record-context';
import { APP_BOTTOM_NAV, APP_NAV } from './nav';
import { useTranslation } from '@/lib/i18n/useTranslation';

const ADMIN_NAV: BottomItem[] = [
  { to: '/admin', label: 'نظرة عامة', icon: LayoutDashboard },
  { to: '/admin/users', label: 'المستخدمين', icon: Users },
  { to: '/admin/plans', label: 'الخطط', icon: Tags },
  { to: '/admin/prices', label: 'أسعار الأصول', icon: ChartNoAxesCombined },
  { to: '/admin/investment-types', label: 'أنواع الاستثمار', icon: Landmark },
  { to: '/admin/waitlist', label: 'قايمة الانتظار', icon: Hourglass },
  { to: '/admin/audit', label: 'السجل', icon: ScrollText },
];

function AppFrame() {
  const me = useMe();
  const record = useRecord();
  return (
    <AppShell
      nav={APP_NAV}
      bottomNav={APP_BOTTOM_NAV}
      onRecord={() => {
        record();
      }}
      adminLink={me.data?.user.role === 'ADMIN' ? true : undefined}
    />
  );
}

export function UserShell() {
  return (
    <RecordProvider>
      <AppFrame />
    </RecordProvider>
  );
}

export function AdminShell() {
  const { t } = useTranslation();
  return (
    <AppShell
      nav={[{ items: ADMIN_NAV }]}
      bottomNav={ADMIN_NAV}
      adminLink={false}
      badge={<Badge tone="info">{t('أدمن')}</Badge>}
    />
  );
}

export function NotFound() {
  const { t } = useTranslation();
  usePrivatePage(t('الصفحة دي مش موجودة'));
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <p className="tabular text-number-xl text-brand-600">404</p>
        <h1 className="text-h2">{t('الصفحة دي مش موجودة')}</h1>
        <Link to="/" className="text-body-strong text-brand-600 hover:underline">
          {t('ارجع للرئيسية')}
        </Link>
      </div>
    </div>
  );
}
