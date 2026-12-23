import { useTranslation } from '@/lib/i18n/useTranslation';
import { Crown, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { messageFor, type Subscription } from '@/lib/api/client';
import { daysUntil } from '@/lib/format';
import { useSubscriptionAction } from './hooks';
import { PLAN_NAMES } from './plan-copy';

export function SubscriptionCard({
  subscription,
  compact = false,
}: {
  subscription: Subscription;
  compact?: boolean;
}) {
  const { t: tr, dates, locale } = useTranslation();
  const trial = useSubscriptionAction('trial');
  const paid = subscription.planCode !== 'FREE';

  return (
    <Card className={paid ? 'border-transparent bg-ink-900 text-white' : ''}>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              className={`grid size-10 place-items-center rounded-sm ${paid ? 'bg-brand-500' : 'bg-accent-50 text-warning-700'}`}
            >
              {paid ? <Crown className="size-5" /> : <Sparkles className="size-5" />}
            </span>
            <div>
              <p className={`text-caption ${paid ? 'text-white/60' : 'text-ink-600'}`}>
                {tr('خطتك الحالية')}
              </p>
              <p className="text-h2">{tr(PLAN_NAMES[subscription.planCode])}</p>
            </div>
          </div>
          <StatusBadge subscription={subscription} />
        </div>

        {subscription.currentPeriodEnd && (
          <p className={`text-body ${paid ? 'text-white/75' : 'text-ink-600'}`}>
            {subscription.cancelAtPeriodEnd
              ? tr('هتنتهي في')
              : subscription.status === 'TRIALING'
                ? tr('التجربة بتخلص في')
                : tr('بتتجدد في')}{' '}
            {dates.date(subscription.currentPeriodEnd)}
            {subscription.status === 'TRIALING' &&
              (locale === 'en'
                ? ` · ${daysUntil(subscription.currentPeriodEnd)} ${tr('أيام')}`
                : ` · ${tr('فاضل')} ${daysUntil(subscription.currentPeriodEnd)} ${tr('أيام')}`)}
          </p>
        )}

        {subscription.trialAvailable && (
          <div className="flex flex-col gap-3">
            <p className="text-body text-ink-600">
              {tr('جرّب بريميوم 7 أيام ببلاش. مش محتاج كارت.')}
            </p>
            <ErrorNote message={trial.error ? messageFor(trial.error) : null} />
            <Button
              variant="brand"
              loading={trial.isPending}
              onClick={() => {
                trial.mutate();
              }}
              className="self-start"
            >
              {tr('ابدأ التجربة المجانية')}
            </Button>
          </div>
        )}

        {!compact && !subscription.trialAvailable && !paid && (
          <p className="text-body text-ink-600">
            {tr('الدفع أونلاين جاي قريب. لحد ما يتفتح، تقدر تكلمنا ونفعّلك الخطة.')}
          </p>
        )}

        {compact && (
          <Link
            to="/subscription"
            className={`text-caption-medium ${paid ? 'text-brand-400' : 'text-brand-600'} hover:underline`}
          >
            {tr('تفاصيل الاشتراك')}
          </Link>
        )}
      </div>
    </Card>
  );
}

function StatusBadge({ subscription }: { subscription: Subscription }) {
  const { t: tr } = useTranslation();
  if (subscription.cancelAtPeriodEnd) return <Badge tone="warning">{tr('متلغي التجديد')}</Badge>;
  if (subscription.status === 'TRIALING') return <Badge tone="accent">{tr('تجربة')}</Badge>;
  if (subscription.status === 'ACTIVE') return <Badge tone="brand">{tr('مفعّل')}</Badge>;
  return <Badge>{tr('مجاني')}</Badge>;
}
