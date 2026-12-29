import { useTranslation } from '@/lib/i18n/useTranslation';
import { Shield } from 'lucide-react';
import { Link } from 'react-router';
import type { FinancialPlan } from '@/lib/api/client';
import { formatAmount, formatCount } from '@/lib/format';
import { monthYearOf } from '@/features/goals/goal-text';
import { monthsLabel } from '@/features/goals/goal-text';
import { say } from '@/lib/i18n/ui-text';

export function EmergencyCard({ plan }: { plan: FinancialPlan }) {
  const { t: tr, locale: uiLocale } = useTranslation();
  const { emergency } = plan;
  const monthly = plan.goals.items.find((item) => item.goalId === emergency.goalId);
  const months = emergency.months === null ? null : Math.round(emergency.months * 10) / 10;
  const width =
    months === null ? 0 : Math.min(100, Math.round((months / emergency.targetMonths) * 100));
  const advice =
    monthly && monthly.monthlyContribution > 0 && emergency.etaDate
      ? say(
          `بـ ${formatAmount(monthly.monthlyContribution)} في الشهر هتوصل ${monthsLabel(emergency.targetMonths, uiLocale)} في ${monthYearOf(emergency.etaDate, uiLocale)}.`,
          `At ${formatAmount(monthly.monthlyContribution)} per month, your fund will cover ${monthsLabel(emergency.targetMonths, uiLocale)} by ${monthYearOf(emergency.etaDate, uiLocale)}.`,
        )
      : say(
          `الهدف إن الصندوق يغطي ${monthsLabel(emergency.targetMonths, uiLocale)} من مصاريفك.`,
          `The goal is to cover ${monthsLabel(emergency.targetMonths, uiLocale)} of expenses.`,
        );

  return (
    <section
      aria-label={tr('صندوق الطوارئ')}
      className="flex min-w-0 flex-col gap-3 rounded-md bg-accent-50 p-6"
    >
      <span className="grid size-10 place-items-center self-start rounded-full bg-bg-surface text-ink-900">
        <Shield className="size-5" aria-hidden />
      </span>
      <h2 className="text-h3">
        <Link to={emergency.goalId ? `/goals/${emergency.goalId}` : '/goals'}>
          {tr('صندوق الطوارئ')}
        </Link>
      </h2>
      <p className="tabular flex items-baseline gap-2">
        <span className="text-number-l">{months === null ? '—' : formatCount(months)}</span>
        <span className="text-caption text-ink-600">
          {say(
            `من ${monthsLabel(emergency.targetMonths, uiLocale)}`,
            `of ${monthsLabel(emergency.targetMonths, uiLocale)}`,
          )}
        </span>
      </p>
      <div className="h-2 overflow-hidden rounded-pill bg-bg-surface">
        <div className="h-full rounded-pill bg-accent-500" style={{ width: `${width}%` }} />
      </div>
      <p className="text-caption">{advice}</p>
    </section>
  );
}
