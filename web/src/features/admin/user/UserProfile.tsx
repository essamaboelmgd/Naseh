import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import type { AdminUserDetail } from '@/lib/api/client';
import { formatCount, formatPhone } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { CLIENT_LABELS, governorateLabel, sourceLabel } from '../labels';
import { DetailList } from '../parts/DetailList';

const CLIENT_THEMES = { system: 'زي الجهاز', light: 'فاتح', dark: 'غامق' } as const;

export function UserProfile({ detail }: { detail: AdminUserDetail }) {
  const { t, dates } = useTranslation();
  const { user, attribution, activity, waitlist } = detail;
  const yes = (value: boolean) => t(value ? 'أيوه' : 'لأ');
  const contact = (value: string | null, verified: boolean): ReactNode =>
    value && (
      <span className="inline-flex flex-wrap items-center justify-end gap-2">
        <bdi dir="ltr" className="break-all">
          {value}
        </bdi>
        <Badge tone={verified ? 'brand' : 'warning'}>{t(verified ? 'متأكد' : 'مش متأكد')}</Badge>
      </span>
    );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card className="flex flex-col gap-3 p-5">
        <CardHeader title={t('الحساب')} />
        <DetailList
          rows={[
            ['الموبايل', contact(user.phone && formatPhone(user.phone), detail.phoneVerified)],
            ['الإيميل', contact(user.email, detail.emailVerified)],
            ['المحافظة', t(governorateLabel(user.governorate))],
            ['سجّل يوم', `${dates.date(user.createdAt)} · ${dates.time(user.createdAt)}`],
            [
              'آخر ظهور',
              user.lastSeenAt && `${dates.date(user.lastSeenAt)} · ${dates.time(user.lastSeenAt)}`,
            ],
            ['كمّل الإعداد', yes(user.onboarded)],
            ['التحقق بخطوتين', yes(user.twoFactor)],
            ['يوم القبض', user.salaryDay],
            ['العملة', user.currency],
            ['اللغة', t(user.locale === 'en' ? 'إنجليزي' : 'عربي')],
            ['المظهر', t(CLIENT_THEMES[user.theme])],
          ]}
        />
      </Card>
      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-3 p-5">
          <CardHeader title={t('جه منين')} />
          <DetailList
            rows={[
              ['المصدر', <bdi key="source">{t(sourceLabel(attribution.utmSource))}</bdi>],
              ['النوع', attribution.utmMedium && <bdi>{attribution.utmMedium}</bdi>],
              ['الحملة', attribution.utmCampaign && <bdi>{attribution.utmCampaign}</bdi>],
              ['الإعلان', attribution.utmContent && <bdi>{attribution.utmContent}</bdi>],
              ['الموقع اللي حوّله', attribution.referrer && <bdi>{attribution.referrer}</bdi>],
              [
                'سجّل من',
                attribution.signupClient &&
                  t(CLIENT_LABELS[attribution.signupClient] ?? attribution.signupClient),
              ],
              [
                'قايمة الانتظار',
                waitlist &&
                  `${t('رقم')} ${formatCount(waitlist.position)} · ${dates.date(waitlist.createdAt)}`,
              ],
            ]}
          />
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <CardHeader title={t('عمل إيه في ناصح')} />
          <DetailList
            rows={[
              ['الحسابات', formatCount(activity.accounts)],
              ['العمليات', formatCount(activity.transactions)],
              ['الميزانيات', formatCount(activity.budgets)],
              ['الأهداف', formatCount(activity.goals)],
              ['الديون والسلف', formatCount(activity.debts)],
              ['الالتزامات والاشتراكات', formatCount(activity.recurring)],
              ['الاستثمارات', formatCount(activity.holdings)],
            ]}
          />
        </Card>
      </div>
    </div>
  );
}
