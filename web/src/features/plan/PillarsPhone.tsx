import { useTranslation } from '@/lib/i18n/useTranslation';
import { Check, Receipt, Shield, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import { createElement } from 'react';
import { Card } from '@/components/ui/Card';
import type { FinancialPlan, HealthComponent } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { SectionHeader } from '@/features/home/SectionHeader';
import {
  COMPONENT_LABEL,
  STATUS_TEXT,
  STRATEGY_NOTE,
  STRATEGY_TITLE,
  componentTarget,
  componentValue,
  splitLabel,
  type Strategy,
} from './plan-text';

const PILLAR_ICON: Record<HealthComponent['key'], LucideIcon> = {
  SAVINGS_RATE: TrendingUp,
  EMERGENCY_FUND: Shield,
  DEBT_LOAD: Users,
  FIXED_COSTS: Receipt,
  BUDGET_ADHERENCE: Check,
};

function Pillar({ component, wide }: { component: HealthComponent; wide: boolean }) {
  const { t: tr, locale } = useTranslation();
  return (
    <Card className={cn('flex flex-col gap-1.5 p-4', wide && 'col-span-2')}>
      <span className="flex items-center justify-between gap-2">
        <span className="text-caption-medium text-ink-600">
          {tr(COMPONENT_LABEL[component.key])}
        </span>
        {createElement(PILLAR_ICON[component.key], {
          className: cn('size-4', STATUS_TEXT[component.status]),
          'aria-hidden': true,
        })}
      </span>
      <span className="tabular text-number-l max-lg:text-[22px]">
        {componentValue(component, locale)}
      </span>
      <span className={cn('text-caption', STATUS_TEXT[component.status])}>
        {component.status === 'GOOD'
          ? `${tr('الهدف')} ${componentTarget(component, locale)} ✓`
          : component.reason.text}
      </span>
    </Card>
  );
}

export function PillarsPhone({ components: all }: { components: HealthComponent[] }) {
  const components = all.filter(
    (component) => component.key !== 'BUDGET_ADHERENCE' || component.status !== 'UNKNOWN',
  );
  return (
    <section className="flex flex-col gap-3 lg:hidden">
      <SectionHeader
        title={say('أعمدة صحتك المالية', 'What your score is built on')}
        action={null}
      />
      <div className="grid grid-cols-2 gap-3">
        {components.map((component, index) => (
          <Pillar
            key={component.key}
            component={component}
            wide={components.length % 2 === 1 && index === components.length - 1}
          />
        ))}
      </div>
    </section>
  );
}

export function StrategyPhone({
  plan,
  onPick,
  pending,
}: {
  plan: FinancialPlan;
  onPick: (strategy: Strategy) => void;
  pending: boolean;
}) {
  const { t: tr } = useTranslation();
  return (
    <section className="flex flex-col gap-3 lg:hidden">
      <h2 className="text-h2">{tr('استراتيجية الشهر')}</h2>
      <Card className="flex flex-col p-2">
        <div role="radiogroup" aria-label={tr('استراتيجية الشهر')}>
          {plan.strategies.map((strategy) => {
            const active = strategy.code === plan.settings.strategy;
            return (
              <button
                key={strategy.code}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={pending}
                onClick={() => {
                  onPick(strategy.code);
                }}
                className="flex w-full items-center justify-between gap-3 p-4 text-start"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-body-strong">
                    {strategy.code === 'RULE_50_30_20' ? (
                      <bdi dir="ltr">{splitLabel(strategy.split)}</bdi>
                    ) : (
                      tr(STRATEGY_TITLE[strategy.code])
                    )}
                  </span>
                  <span className="text-caption text-ink-600">
                    {strategy.code === 'PAY_YOURSELF_FIRST' && active
                      ? `${tr('ادخر')} ${formatCount(plan.settings.savingsPercent)}% ${tr('أول ما تقبض')}`
                      : tr(STRATEGY_NOTE[strategy.code])}
                  </span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full border',
                    active
                      ? 'border-brand-500 bg-brand-500 text-white'
                      : 'border-line-default bg-white',
                  )}
                >
                  {active && <Check className="size-4" />}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
