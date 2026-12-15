import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { currencyLabel } from '@/features/finance/labels';
import type { Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { GoalBar } from './GoalBar';
import { etaSentence, monthYearOf } from './goal-text';

/** The dark hero of the goals page: the goal closest to its target. */
export function NearestGoalCard({ goal, onDeposit }: { goal: Goal; onDeposit: () => void }) {
  return (
    <section
      aria-label={goal.name}
      className="flex min-w-0 flex-col gap-[18px] rounded-lg bg-ink-900 p-7 text-white"
    >
      <div className="flex items-center justify-between gap-3">
        <Link to={`/goals/${goal.id}`} className="text-h2">
          {goal.deadline ? `${goal.name} · ${monthYearOf(goal.deadline)}` : goal.name}
        </Link>
        <Badge tone="brand">الأقرب للتحقيق</Badge>
      </div>
      <p className="tabular flex items-baseline gap-2.5">
        <span dir="ltr" className="text-number-xl">
          {formatAmount(goal.savedAmount)}
        </span>
        <span className="text-h3 text-ink-400">
          من {formatAmount(goal.targetAmount)} {currencyLabel('EGP')}
        </span>
      </p>
      <GoalBar goal={goal} size="lg" track="bg-ink-800" fill="bg-brand-400" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-body text-ink-400">{etaSentence(goal)}</p>
        <Button variant="brand" icon={<Plus />} onClick={onDeposit}>
          {goal.monthlyContribution > 0
            ? `حط ${formatAmount(goal.monthlyContribution)} دلوقتي`
            : 'ضيف فلوس'}
        </Button>
      </div>
    </section>
  );
}
