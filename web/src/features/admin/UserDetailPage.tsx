import { ArrowRight } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { useMe } from '@/features/auth/session-hooks';
import { Money } from '@/features/finance/Money';
import type { AdminUserDetail } from '@/lib/api/client';
import { formatCount, formatPhone } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useAdminUser } from './hooks';
import { FilterTabs } from './parts/FilterTabs';
import { QueryView } from './parts/QueryView';
import { UserActions } from './user/UserActions';
import { UserBilling } from './user/UserBilling';
import { UserFinance } from './user/UserFinance';
import { UserProfile } from './user/UserProfile';
import { UserSecurity } from './user/UserSecurity';
import { StatusBadge } from './UserBadges';

const TABS = {
  profile: 'البيانات',
  billing: 'الاشتراك والدفع',
  finance: 'فلوسه',
  security: 'الأجهزة والسجل',
} as const;
type Tab = keyof typeof TABS;

export function UserDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const detail = useAdminUser(id);
  return (
    <>
      <Link
        to="/admin/users"
        className="mb-2 inline-flex min-h-11 items-center gap-1 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
        {t('كل المستخدمين')}
      </Link>
      <QueryView query={detail}>{(data) => <UserView key={id} detail={data} />}</QueryView>
    </>
  );
}

function UserView({ detail }: { detail: AdminUserDetail }) {
  const { t, dates } = useTranslation();
  const [params, setParams] = useSearchParams();
  const me = useMe();
  const { user, subscription } = detail;
  const wanted = params.get('tab') ?? '';
  const tab: Tab = Object.hasOwn(TABS, wanted) ? (wanted as Tab) : 'profile';
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden
            className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-500 text-h2 text-white"
          >
            {user.name?.charAt(0) ?? t('؟')}
          </span>
          <div className="min-w-0">
            <h2 className="flex flex-wrap items-center gap-2 text-h1 break-words">
              {user.name ?? t('بدون اسم')}
              {user.role === 'ADMIN' && <Badge tone="info">{t('أدمن')}</Badge>}
              <StatusBadge status={user.status} />
            </h2>
            <p className="text-body text-ink-600">
              <bdi dir="ltr">{user.phone ? formatPhone(user.phone) : user.email}</bdi>
            </p>
          </div>
        </div>
        <UserActions detail={detail} isSelf={me.data?.user.id === user.id} />
      </div>
      <StatGrid>
        <StatPanel
          label={t('الباقة')}
          note={
            subscription.currentPeriodEnd &&
            `${t('لحد')} ${dates.date(subscription.currentPeriodEnd)}`
          }
        >
          <p className="text-h2">{subscription.planName}</p>
        </StatPanel>
        <StatPanel label={t('دفع لحد دلوقتي')}>
          <Money size="l" value={detail.totalPaid} />
        </StatPanel>
        <StatPanel
          label={t('عمليات سجّلها')}
          note={
            detail.activity.lastRecordedAt &&
            `${t('آخر واحدة')} ${dates.date(detail.activity.lastRecordedAt)}`
          }
        >
          <p className="tabular text-number-l">{formatCount(detail.activity.transactions)}</p>
        </StatPanel>
        <StatPanel label={t('آخر ظهور')} note={`${t('سجّل يوم')} ${dates.date(user.createdAt)}`}>
          <p className="text-h2">{user.lastSeenAt ? dates.dayMonth(user.lastSeenAt) : '—'}</p>
        </StatPanel>
      </StatGrid>
      <div className="my-6">
        <FilterTabs
          label={t('أقسام صفحة المستخدم')}
          value={tab}
          onChange={(value) => setParams({ tab: value }, { replace: true })}
          tabs={(Object.keys(TABS) as Tab[]).map((value) => ({ value, label: t(TABS[value]) }))}
        />
      </div>
      {tab === 'profile' && <UserProfile detail={detail} />}
      {tab === 'billing' && <UserBilling detail={detail} />}
      {tab === 'finance' && <UserFinance userId={user.id} />}
      {tab === 'security' && <UserSecurity detail={detail} />}
    </>
  );
}
