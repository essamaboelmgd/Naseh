import { useTranslation } from '@/lib/i18n/useTranslation';
import { Gift } from 'lucide-react';
import type { Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { monthsLabel } from './goal-text';

/** The yellow note under the list: the last goal finished and where its monthly money can go next. */
export function LastCompletedCard({ goal }: { goal: Goal }) {
  const { locale: uiLocale } = useTranslation();
  const months = goal.monthsToComplete;
  return (
    <section className="flex flex-col gap-2.5 rounded-md bg-accent-50 p-4">
      <h2 className="flex items-center gap-2 text-h3">
        <Gift className="size-[18px]" aria-hidden />
        خلّصت هدف «{goal.name}»
      </h2>
      <p className="text-body">
        جمعت {formatAmount(goal.savedAmount)}
        {months ? ` في ${monthsLabel(months, uiLocale)}` : ''}.
        {goal.monthlyContribution > 0
          ? ` نحوّل الـ ${formatAmount(goal.monthlyContribution)} الشهرية لهدف تاني؟`
          : ''}
      </p>
    </section>
  );
}
