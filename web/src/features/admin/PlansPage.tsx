import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import { planHighlights } from '@/features/subscription/plan-copy';
import { deleteAdminPlansByCode, unwrap, type AdminPlans } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { PlanForm } from './PlanForm';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { QueryView } from './parts/QueryView';
import { useAdminMutation, useAdminPlans } from './parts/queries';

export type AdminPlan = AdminPlans['plans'][number];

export function PlansPage() {
  const { t } = useTranslation();
  const plans = useAdminPlans();
  const [editing, setEditing] = useState<AdminPlan | 'new' | null>(null);
  const [removing, setRemoving] = useState<AdminPlan | null>(null);
  const remove = useAdminMutation(
    (code: string) => unwrap(deleteAdminPlansByCode({ path: { code } })),
    () => setRemoving(null),
  );
  return (
    <>
      <PageHeader
        title={t('الباقات')}
        description={t('اللي تعدّله هنا بيظهر على طول في الموقع والتطبيق.')}
        action={
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden />
            {t('باقة جديدة')}
          </Button>
        }
      />
      <QueryView query={plans}>
        {(data) => (
          <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
            {data.plans.map((plan) => (
              <PlanCard
                key={plan.code}
                plan={plan}
                onEdit={() => setEditing(plan)}
                onRemove={() => {
                  remove.reset();
                  setRemoving(plan);
                }}
              />
            ))}
          </div>
        )}
      </QueryView>
      {editing && (
        <PlanForm plan={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <ConfirmDialog
          title={`${t('امسح باقة')} ${removing.name}`}
          confirmLabel={t(removing.deletable ? 'امسح الباقة' : 'اخفي الباقة')}
          busy={remove.isPending}
          error={remove.error}
          onConfirm={() => remove.mutate(removing.code)}
          onClose={() => setRemoving(null)}
        >
          {t(
            removing.deletable
              ? 'محدش اشترك في الباقة دي، فهتتمسح نهائيًا.'
              : 'في ناس اشتركت أو طلبت الباقة دي. هتختفي من البيع، والمشتركين هيكمّلوا لحد ما مدتهم تخلص.',
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function PlanCard({
  plan,
  onEdit,
  onRemove,
}: {
  plan: AdminPlan;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const prices: [string, number][] = [
    [t('شهر'), plan.monthlyPrice],
    [t('سنة'), plan.yearlyPrice],
    ...(plan.customDays
      ? [[daysWord(plan.customDays), plan.customPrice ?? 0] satisfies [string, number]]
      : []),
  ];
  const sold = prices.filter(([, price]) => price > 0);
  return (
    <Card className={cn('flex flex-col gap-4 p-5', plan.highlighted && 'border-brand-500')}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-h3">{plan.name}</h2>
          <p dir="ltr" className="text-end text-caption text-ink-600">
            {plan.nameEn}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {plan.highlighted && <Badge tone="accent">{t('مميزة')}</Badge>}
          <Badge tone={plan.active ? 'brand' : 'neutral'}>
            {t(plan.active ? 'ظاهرة للبيع' : 'مخفية')}
          </Badge>
        </div>
      </div>
      {sold.length > 0 ? (
        <dl className="flex flex-col gap-2 rounded-field bg-bg-soft p-4">
          {sold.map(([label, price]) => (
            <div key={label} className="flex items-baseline justify-between">
              <dt className="text-body text-ink-600">{label}</dt>
              <dd>
                <Money value={price} size="m" />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-field bg-bg-soft p-4 text-body-strong">
          {t(plan.code === 'FREE' ? 'مجاني للكل' : 'من غير سعر، فمش بتتباع')}
        </p>
      )}
      <ul className="flex flex-col gap-1 text-caption text-ink-600">
        {planHighlights(plan.limits, t).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line-default pt-4">
        <p className="text-caption-medium text-ink-600">
          {plan.subscribers
            ? `${t('مشتركين دلوقتي:')} ${plan.subscribers}`
            : t(plan.code === 'FREE' ? 'الباقة الأساسية' : 'مفيش مشتركين')}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" aria-label={`${t('عدّل باقة')} ${plan.name}`} onClick={onEdit}>
            <Pencil aria-hidden />
            {t('عدّل')}
          </Button>
          {!plan.builtIn && (
            <Button
              variant="danger"
              size="icon"
              aria-label={`${t('امسح باقة')} ${plan.name}`}
              onClick={onRemove}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
