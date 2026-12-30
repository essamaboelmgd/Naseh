import { Check } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import type { Plan } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { planHighlights, soldTerms, yearlySaving } from './plan-copy';

export function PlanOffer({
  plan,
  current,
  locked,
  onBuy,
  trial,
}: {
  plan: Plan;
  current: boolean;
  locked: boolean;
  onBuy: () => void;
  /** Set while the person can still take the free days on this plan. */
  trial?: { pending: boolean; onStart: () => void } | undefined;
}) {
  const { t: tr, locale } = useTranslation();
  const terms = soldTerms(plan);
  const [main, ...rest] = terms;
  const saving = yearlySaving(plan);
  const termName = (term: (typeof terms)[number]) =>
    term.value === 'CUSTOM' ? daysWord(plan.customDays ?? 0) : tr(term.label);
  return (
    <Card
      className={cn(
        'flex flex-col gap-5 p-6',
        plan.highlighted && 'ring-2 ring-brand-500',
        plan.code === 'FREE' && 'max-lg:order-last',
      )}
    >
      <div className="flex flex-col gap-1.5">
        <h3 className="flex flex-wrap items-center gap-2 text-h3 break-words">
          {locale === 'en' ? plan.nameEn : plan.name}
          {current && <Badge tone="brand">{tr('باقتك')}</Badge>}
        </h3>
        <p className="text-body text-ink-600">
          {locale === 'en' ? plan.descriptionEn : plan.description}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        {main ? (
          <p className="flex flex-wrap items-baseline gap-1.5">
            <Money value={main.price} size="l" />
            <span className="text-caption-medium text-ink-600">/ {termName(main)}</span>
          </p>
        ) : plan.code === 'FREE' ? (
          <p className="flex flex-wrap items-baseline gap-1.5">
            <Money value={0} size="l" />
            <span className="text-caption-medium text-ink-600">/ {tr('على طول')}</span>
          </p>
        ) : (
          <p className="text-h3 text-ink-600">{tr('مش متاحة للشراء')}</p>
        )}
        {rest.map((term) => (
          <p key={term.value} className="flex flex-wrap items-center gap-1.5 text-caption">
            <Money value={term.price} className="text-caption-medium" /> / {termName(term)}
            {term.value === 'YEAR' && saving > 0 && (
              <Badge tone="brand">{`${tr('وفّر')} ${saving}%`}</Badge>
            )}
          </p>
        ))}
      </div>
      {trial && (
        <div className="flex flex-col gap-1.5">
          <Button block loading={trial.pending} disabled={trial.pending} onClick={trial.onStart}>
            {tr('ابدأ 7 أيام ببلاش')}
          </Button>
          <p className="text-center text-caption text-ink-600">
            {tr('من غير دفع، ومفيش تجديد تلقائي.')}
          </p>
        </div>
      )}
      {plan.code !== 'FREE' && (
        <Button
          block
          variant={plan.highlighted && !trial ? 'primary' : 'secondary'}
          disabled={locked || !main}
          onClick={onBuy}
        >
          {tr(current ? 'مدّد' : 'اشترك')}
        </Button>
      )}
      <ul className="flex flex-col gap-2.5 border-t border-line-default pt-5">
        {planHighlights(plan.limits, tr).map((line) => (
          <li key={line} className="flex items-start gap-2 text-body">
            <Check className="mt-0.5 size-[18px] shrink-0 text-brand-600" aria-hidden />
            {line}
          </li>
        ))}
      </ul>
    </Card>
  );
}
