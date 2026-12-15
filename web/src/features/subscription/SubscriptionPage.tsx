import { Check } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Segmented } from '@/components/ui/Segmented';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { messageFor, type Plan } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatPiastres } from '@/lib/format';
import { useSubscriptionAction, usePlans } from './hooks';
import { PLAN_NAMES, planHighlights } from './plan-copy';
import { SubscriptionCard } from './SubscriptionCard';

type Interval = 'YEAR' | 'MONTH';

export function SubscriptionPage() {
  const me = useMe();
  const plans = usePlans();
  const [interval, setInterval] = useState<Interval>('YEAR');
  const cancel = useSubscriptionAction('cancel');
  const resume = useSubscriptionAction('resume');

  if (me.isPending || plans.isPending) return <PageSpinner />;
  if (!me.data || !plans.data)
    return <ErrorNote message="مقدرناش نجيب بيانات الاشتراك. جرّب تاني." />;

  const subscription = me.data.subscription;
  const actionError = cancel.error ?? resume.error;

  return (
    <>
      <PageHeader title="الاشتراك" description="ادفع بس لما ناصح يوفرلك أكتر من تمنه." />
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
                كمّل التجديد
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
                إلغاء التجديد
              </Button>
            )}
          </div>
        )}

        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h2">الخطط</h2>
            <Segmented
              label="مدة الدفع"
              value={interval}
              onChange={setInterval}
              options={[
                { value: 'YEAR', label: 'سنوي' },
                { value: 'MONTH', label: 'شهري' },
              ]}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {plans.data.plans.map((plan) => (
              <PlanCard
                key={plan.code}
                plan={plan}
                interval={interval}
                current={plan.code === subscription.planCode}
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
}: {
  plan: Plan;
  interval: Interval;
  current: boolean;
}) {
  const highlighted = plan.code === 'PREMIUM';
  const price = interval === 'YEAR' ? plan.yearlyPrice : plan.monthlyPrice;

  return (
    <Card
      className={cn(
        'flex flex-col gap-5 p-6',
        highlighted && 'border-transparent bg-ink-900 text-white',
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-h2">{PLAN_NAMES[plan.code]}</h3>
        {current ? (
          <Badge tone="brand">خطتك</Badge>
        ) : (
          highlighted && <Badge tone="brand">الأكثر اختياراً</Badge>
        )}
      </div>
      <p className="flex items-baseline gap-2">
        <span className="tabular text-number-l">
          {price === 0 ? 'ببلاش' : formatPiastres(price, '')}
        </span>
        {price > 0 && (
          <span className={cn('text-caption', highlighted ? 'text-white/60' : 'text-ink-600')}>
            ج.م / {interval === 'YEAR' ? 'سنة' : 'شهر'}
          </span>
        )}
      </p>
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
