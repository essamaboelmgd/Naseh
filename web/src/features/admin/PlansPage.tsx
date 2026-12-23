import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState, type SubmitEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { PLAN_NAMES, planHighlights } from '@/features/subscription/plan-copy';
import { usePlans } from '@/features/subscription/hooks';
import { messageFor, type Plan } from '@/lib/api/client';
import { useUpdatePlan } from './hooks';

const toPounds = (piastres: number) => String(piastres / 100);
const toPiastres = (pounds: string) => Math.round(Number(pounds) * 100);

export function PlansPage() {
  const { t: translateCopy } = useTranslation();
  const plans = usePlans();
  if (plans.isPending) return <PageSpinner />;
  if (plans.isError) return <PageError message={messageFor(plans.error)} />;
  const free = plans.data.plans.find((plan) => plan.code === 'FREE');

  return (
    <>
      <PageHeader
        title={translateCopy('الخطط والأسعار')}
        description={translateCopy('أي تغيير هنا بيظهر للمستخدمين فوراً ويتسجل في السجل.')}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        {plans.data.plans
          .filter((plan) => plan.code !== 'FREE')
          .map((plan) => (
            <PlanEditor key={plan.code} plan={plan} />
          ))}
        {free && (
          <Card className="flex flex-col gap-3 p-6">
            <CardHeader title={translateCopy(PLAN_NAMES.FREE)} description={translateCopy('من غير سعر')} />
            <ul className="flex flex-col gap-1.5 text-body text-ink-600">
              {planHighlights(free.limits, translateCopy).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

function PlanEditor({ plan }: { plan: Plan }) {
  const { t: translateCopy } = useTranslation();
  const [monthly, setMonthly] = useState(toPounds(plan.monthlyPrice));
  const [yearly, setYearly] = useState(toPounds(plan.yearlyPrice));
  const update = useUpdatePlan();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    update.mutate({
      code: plan.code,
      body: { monthlyPrice: toPiastres(monthly), yearlyPrice: toPiastres(yearly) },
    });
  };

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <CardHeader title={translateCopy(PLAN_NAMES[plan.code])} />
        <Input
          label={translateCopy('شهري (ج.م)')}
          type="number"
          min={0}
          step="0.01"
          value={monthly}
          onChange={(event) => {
            setMonthly(event.target.value);
          }}
        />
        <Input
          label={translateCopy('سنوي (ج.م)')}
          type="number"
          min={0}
          step="0.01"
          value={yearly}
          onChange={(event) => {
            setYearly(event.target.value);
          }}
        />
        <ErrorNote message={update.error ? messageFor(update.error) : null} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={update.isPending}>
            {translateCopy('احفظ')}
          </Button>
          {update.isSuccess && (
            <span role="status" className="text-caption-medium text-brand-600">
              {translateCopy('اتحفظ')}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
