import { Link } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/Badge';
import { useMe } from '@/features/auth/session-hooks';
import { usePrivatePage } from '@/features/marketing/use-page-meta';
import { RecordProvider } from '@/features/transactions/RecordProvider';
import { useRecord } from '@/features/transactions/record-context';
import { TourProvider } from '@/features/tour/TourProvider';
import { ADMIN_BOTTOM_NAV, ADMIN_NAV } from './admin-nav';
import { APP_BOTTOM_NAV, APP_NAV } from './nav';
import { useTranslation } from '@/lib/i18n/useTranslation';

function AppFrame() {
  const me = useMe();
  const record = useRecord();
  return (
    <TourProvider>
      <AppShell
        nav={APP_NAV}
        bottomNav={APP_BOTTOM_NAV}
        onRecord={() => {
          record();
        }}
        adminLink={me.data?.user.role === 'ADMIN' ? true : undefined}
      />
    </TourProvider>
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
      nav={ADMIN_NAV}
      bottomNav={ADMIN_BOTTOM_NAV}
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
