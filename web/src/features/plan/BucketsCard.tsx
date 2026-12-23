import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import type { FinancialPlan } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';
import { BUCKET_BAR, BUCKET_LABEL, splitLabel } from './plan-text';

export function BucketsCard({ plan }: { plan: FinancialPlan }) {
  const { t: tr } = useTranslation();
  const strategy = plan.strategies.find((item) => item.code === plan.settings.strategy);
  return (
    <Card className="flex min-w-0 flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">
          {tr('قسمة مرتبك (')}
          {formatAmount(plan.income.expected)})
        </h2>
        {strategy && (
          <span dir="ltr" className="text-caption-medium text-brand-600">
            {splitLabel(plan.settings.allocation ?? strategy.split)}
          </span>
        )}
      </div>
      <ul className="flex flex-col gap-4">
        {plan.buckets.map((bucket) => {
          const label = BUCKET_LABEL[bucket.key];
          const width =
            bucket.planned > 0
              ? Math.min(100, Math.round((bucket.spent / bucket.planned) * 100))
              : 0;
          return (
            <li key={bucket.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-body-strong">{tr(label.title)}</span>
                <span
                  dir="ltr"
                  className={cn(
                    'tabular text-caption-medium',
                    bucket.status === 'OVER' ? 'text-danger-500' : 'text-ink-600',
                  )}
                >
                  {formatAmount(bucket.spent)} / {formatAmount(bucket.planned)} {tr('ج.م')}
                </span>
              </div>
              <div
                role="meter"
                aria-label={tr(label.title)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={width}
                className="h-2 overflow-hidden rounded-pill bg-bg-soft"
              >
                <div
                  className={cn('h-full rounded-pill', BUCKET_BAR[bucket.key])}
                  style={{ width: `${width}%` }}
                />
              </div>
              <p className="mt-0.5 text-caption text-ink-600">{tr(label.note)}</p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
