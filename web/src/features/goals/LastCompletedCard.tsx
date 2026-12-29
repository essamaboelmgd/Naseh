import { say } from '@/lib/i18n/ui-text';
import { Gift } from 'lucide-react';
import type { Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { monthsLabel } from './goal-text';

/** The yellow note under the list: the last goal finished and where its monthly money can go next. */
export function LastCompletedCard({ goal }: { goal: Goal }) {
  const months = goal.monthsToComplete;
  return (
    <section className="flex flex-col gap-2.5 rounded-md bg-accent-50 p-4">
      <h2 className="flex items-center gap-2 text-h3">
        <Gift className="size-[18px]" aria-hidden />
        {say(`خلّصت هدف «${goal.name}»`, `You completed “${goal.name}”`)}
      </h2>
      <p className="text-body">
        {say(`جمعت ${formatAmount(goal.savedAmount)}`, `Saved ${formatAmount(goal.savedAmount)}`)}
        {months ? say(` في ${monthsLabel(months, 'ar')}`, ` in ${monthsLabel(months, 'en')}`) : ''}.
        {goal.monthlyContribution > 0
          ? say(
              ` نحوّل الـ ${formatAmount(goal.monthlyContribution)} الشهرية لهدف تاني؟`,
              ` Move the monthly ${formatAmount(goal.monthlyContribution)} to another goal?`,
            )
          : ''}
      </p>
    </section>
  );
}
