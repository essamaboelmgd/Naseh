import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { Goal } from '@/lib/api/client';
import { formatAmount, joinDetails } from '@/lib/format';
import { GoalBar } from './GoalBar';
import { etaSentence, monthYearOf } from './goal-text';

/** The dark hero of the goals page: the goal closest to its target. */
export function NearestGoalCard({ goal, onDeposit }: { goal: Goal; onDeposit: () => void }) {
  const { t: tr, locale: uiLocale, currency } = useTranslation();
  return (
    <section
      aria-label={goal.name}
      className="flex min-w-0 flex-col gap-[18px] rounded-lg bg-ink-900 p-7 text-white"
    >
      <div className="flex items-center justify-between gap-3">
        <Link to={`/goals/${goal.id}`} className="text-h2">
          {joinDetails([goal.name, goal.deadline && monthYearOf(goal.deadline, uiLocale)])}
        </Link>
        <Badge tone="brand">{tr('الأقرب للتحقيق')}</Badge>
      </div>
      <p className="tabular flex items-baseline gap-2.5">
        <span dir="ltr" className="text-number-xl">
          {formatAmount(goal.savedAmount)}
        </span>
        <span className="text-h3 text-ink-400">
          {tr('من')} {formatAmount(goal.targetAmount)} {currency('EGP')}
        </span>
      </p>
      <GoalBar goal={goal} size="lg" track="bg-ink-800" fill="bg-brand-400" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-body text-ink-400">{etaSentence(goal, uiLocale)}</p>
        <Button variant="brand" icon={<Plus />} onClick={onDeposit}>
          {goal.monthlyContribution > 0
            ? say(
                `حط ${formatAmount(goal.monthlyContribution)} دلوقتي`,
                `Add ${formatAmount(goal.monthlyContribution)} now`,
              )
            : tr('ضيف فلوس')}
        </Button>
      </div>
    </section>
  );
}
