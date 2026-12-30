import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { buttonClass } from '@/components/ui/button-style';
import { Card } from '@/components/ui/Card';
import { daysLeftLabel } from '@/features/budgets/budget-status';
import type { Subscription } from '@/lib/api/client';
import { daysUntil } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { OfferCard } from './OfferCard';

const SOURCES = { GIFT: 'هدية', TRIAL: 'تجربة', PAYMENT: 'مدفوع', ADMIN: 'من الإدارة' };

export function SubscriptionCard({
  subscription,
  compact = false,
}: {
  subscription: Subscription;
  compact?: boolean;
}) {
  const { t: tr, locale, dates } = useTranslation();
  const end = subscription.currentPeriodEnd;
  return (
    <>
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex flex-col gap-1">
          <p className="text-caption text-ink-600">{tr('باقتك الحالية')}</p>
          <h2 className="flex flex-wrap items-center gap-2 text-h2">
            {locale === 'en' ? subscription.planNameEn : subscription.planName}
            {subscription.source && <Badge tone="brand">{tr(SOURCES[subscription.source])}</Badge>}
          </h2>
          <p className="text-body text-ink-600">
            {end ? (
              <>
                {tr('هتنتهي في')} {dates.date(end)} · {daysLeftLabel(daysUntil(end), locale)}
              </>
            ) : (
              tr('من غير تاريخ انتهاء')
            )}
          </p>
        </div>
        {compact && (
          <Link className={buttonClass({ variant: 'secondary' })} to="/subscription">
            {tr(subscription.planCode === 'FREE' ? 'شوف الباقات واشترك' : 'مدّد')}
          </Link>
        )}
      </Card>
      <OfferCard />
    </>
  );
}
