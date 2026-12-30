import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import type { AdminUserDetail } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ORDER_STATUS } from '../order-labels';
import { useAdminPlans } from '../parts/queries';

const SOURCES: Record<string, string> = {
  TRIAL: 'تجربة',
  ADMIN: 'من الأدمن',
  PAYMENT: 'دفع',
  GIFT: 'هدية',
};

export function UserBilling({ detail }: { detail: AdminUserDetail }) {
  const { t, dates } = useTranslation();
  const plans = useAdminPlans();
  const planName = (code: string) =>
    plans.data?.plans.find((plan) => plan.code === code)?.name ?? code;
  const gifts = [
    ...detail.redemptions.map((item) => ({ ...item, name: item.code, kind: 'كود' })),
    ...detail.offerClaims.map((item) => ({ ...item, kind: 'عرض' })),
  ].sort((left, right) => right.date.localeCompare(left.date));
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ListCard
        title={t('طلبات الاشتراك والشحن')}
        empty={t('لسه مدفعش ولا طلب باقة.')}
        rows={detail.orders.map((order) => ({
          key: order.id,
          title: `${planName(order.planCode)} · ${daysWord(order.days)}`,
          note: [
            dates.date(order.createdAt),
            t(order.source === 'ADMIN' ? 'من الأدمن' : 'طلبها بنفسه'),
            order.method,
          ],
          end: (
            <>
              <Money value={order.amount} />
              <Badge tone={ORDER_STATUS[order.status].tone}>
                {t(ORDER_STATUS[order.status].label)}
              </Badge>
            </>
          ),
        }))}
      />
      <div className="flex flex-col gap-6">
        <ListCard
          title={t('سجل الباقات')}
          empty={t('على الباقة المجانية من الأول.')}
          rows={detail.history.map((row) => ({
            key: row.id,
            title: planName(row.planCode),
            note: [t(SOURCES[row.source] ?? row.source)],
            end: (
              <span className="text-caption text-ink-600">
                {`${dates.date(row.createdAt)} – ${dates.date(row.currentPeriodEnd)}`}
              </span>
            ),
          }))}
        />
        <ListCard
          title={t('أكواد وعروض استخدمها')}
          empty={t('مستخدمش أكواد ولا عروض.')}
          rows={gifts.map((gift) => ({
            key: `${gift.kind}:${gift.name}:${gift.date}`,
            title: gift.name,
            note: [t(gift.kind)],
            end: <span className="text-caption text-ink-600">{dates.date(gift.date)}</span>,
          }))}
        />
      </div>
    </div>
  );
}

export interface ListRow {
  key: string;
  title: string;
  note: readonly (string | null | undefined)[];
  end?: ReactNode;
}

export function ListCard({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: readonly ListRow[];
}) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <CardHeader title={title} />
      {rows.length === 0 ? (
        <p className="text-body text-ink-600">{empty}</p>
      ) : (
        <ul className="divide-y divide-line-default">
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
            >
              <div className="min-w-0">
                <p className="text-body-strong break-words">
                  <bdi>{row.title}</bdi>
                </p>
                <p className="text-caption break-words text-ink-600">
                  {row.note.filter(Boolean).join(' · ')}
                </p>
              </div>
              {row.end && <div className="flex items-center gap-3">{row.end}</div>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
