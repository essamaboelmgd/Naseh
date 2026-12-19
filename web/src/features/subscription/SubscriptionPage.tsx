import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LogoMark } from '@/components/ui/Logo';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { messageFor, type Plan } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount, formatPiastres } from '@/lib/format';
import { useSubscriptionAction, usePlans } from './hooks';
import { PLAN_NAMES, planHighlights } from './plan-copy';
import { SubscriptionCard } from './SubscriptionCard';

type Interval = 'YEAR' | 'MONTH';

export function SubscriptionPage() {
  const { t: tr } = useTranslation();
  const me = useMe();
  const plans = usePlans();
  const [interval, setInterval] = useState<Interval>('YEAR');
  const cancel = useSubscriptionAction('cancel');
  const resume = useSubscriptionAction('resume');
  const trial = useSubscriptionAction('trial');

  if (me.isPending || plans.isPending) return <PageSpinner />;
  if (!me.data || !plans.data)
    return <PageError message="مقدرناش نجيب بيانات الاشتراك. جرّب تاني." />;

  const subscription = me.data.subscription;
  const actionError = cancel.error ?? resume.error;
  const premium = plans.data.plans.find((plan) => plan.code === 'PREMIUM');
  const saving =
    premium && premium.monthlyPrice > 0
      ? Math.round(100 - (premium.yearlyPrice / (premium.monthlyPrice * 12)) * 100)
      : 0;

  return (
    <>
      <header className="mx-auto mb-8 flex max-w-xl flex-col items-center gap-3 text-center">
        <LogoMark className="size-16" />
        <h1 className="text-h1">{tr('خطط ناصح')}</h1>
        <p className="text-body text-ink-600">ابدأ ببلاش. ادفع لما ناصح يوفرلك أكتر من تمنه.</p>
        <Segmented
          label={tr('مدة الدفع')}
          value={interval}
          onChange={setInterval}
          options={[
            { value: 'YEAR', label: saving > 0 ? `سنوي · وفّر ${formatCount(saving)}%` : 'سنوي' },
            { value: 'MONTH', label: 'شهري' },
          ]}
        />
      </header>
      <div className="flex flex-col gap-8">
        <SubscriptionCard subscription={subscription} />

        {subscription.planCode !== 'FREE' && (
          <div className="flex flex-col gap-3">
            <ErrorNote message={actionError ? messageFor(actionError) : null} />
            {subscription.cancelAtPeriodEnd ? (
              <Button
                variant="secondary"
                className="self-start"
                loading={resume.isPending}
                onClick={() => {
                  resume.mutate();
                }}
              >
                {tr('كمّل التجديد')}
              </Button>
            ) : (
              <Button
                variant="danger"
                className="self-start"
                loading={cancel.isPending}
                onClick={() => {
                  cancel.mutate();
                }}
              >
                {tr('إلغاء التجديد')}
              </Button>
            )}
          </div>
        )}

        <section className="flex flex-col gap-5">
          <div className="grid items-start gap-5 md:grid-cols-3">
            {plans.data.plans.map((plan) => (
              <PlanCard
                key={plan.code}
                plan={plan}
                interval={interval}
                current={plan.code === subscription.planCode}
                action={
                  <PlanAction
                    plan={plan}
                    current={plan.code === subscription.planCode}
                    trial={subscription.trialAvailable}
                    onTrial={() => {
                      trial.mutate();
                    }}
                    pending={trial.isPending}
                  />
                }
              />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function PlanCard({
  plan,
  interval,
  current,
  action,
}: {
  plan: Plan;
  interval: Interval;
  current: boolean;
  action: ReactNode;
}) {
  const { t: tr } = useTranslation();
  const highlighted = plan.code === 'PREMIUM';
  const price = interval === 'YEAR' ? plan.yearlyPrice : plan.monthlyPrice;

  return (
    <Card
      className={cn(
        'flex flex-col gap-5 p-6',
        highlighted && 'border-transparent bg-ink-900 py-8 text-white md:-my-5',
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-h2">{PLAN_NAMES[plan.code]}</h3>
        {current ? (
          <Badge tone="brand">{tr('خطتك')}</Badge>
        ) : (
          highlighted && <Badge tone="brand">{tr('الأكثر اختياراً')}</Badge>
        )}
      </div>
      <p className="flex items-baseline gap-2">
        <span className="tabular text-number-l">
          {price === 0 ? '0' : formatPiastres(price, '')}
        </span>
        {price === 0 ? (
          <span className="text-caption text-ink-600">{tr('للأبد')}</span>
        ) : (
          <span className={cn('text-caption', highlighted ? 'text-white/60' : 'text-ink-600')}>
            ج.م / {interval === 'YEAR' ? tr('سنة') : tr('شهر')}
          </span>
        )}
      </p>
      {action}
      <ul className="flex flex-col gap-2.5">
        {planHighlights(plan.limits).map((line) => (
          <li key={line} className="flex items-center gap-2 text-body">
            <Check
              className={cn('size-4 shrink-0', highlighted ? 'text-brand-400' : 'text-brand-600')}
              aria-hidden
            />
            {line}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PlanAction({
  plan,
  current,
  trial,
  onTrial,
  pending,
}: {
  plan: Plan;
  current: boolean;
  trial: boolean;
  onTrial: () => void;
  pending: boolean;
}) {
  const { t: tr } = useTranslation();
  if (current)
    return (
      <Button variant="secondary" disabled>
        {tr('خطتك الحالية')}
      </Button>
    );
  if (plan.code === 'PREMIUM' && trial)
    return (
      <Button variant="brand" loading={pending} onClick={onTrial}>
        جرّب 7 أيام ببلاش
      </Button>
    );
  return (
    <Button variant="secondary" disabled>
      {plan.code === 'FREE' ? 'ابدأ ببلاش' : tr('قريبًا')}
    </Button>
  );
}
