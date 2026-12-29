import { useTranslation } from '@/lib/i18n/useTranslation';
import { Flame } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { Goal } from '@/lib/api/client';
import { formatAmount, joinDetails } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { GoalBar } from './GoalBar';
import { GoalIcon } from './GoalIcon';
import { deadlineLabel } from './goal-text';

/** The phone frame's lead card: the priority goal (else the nearest) on ink. */
export function GoalHeroPhone({ goal }: { goal: Goal }) {
  const { t: tr, locale: uiLocale, currency } = useTranslation();
  const monthly = goal.monthlyNeeded ?? goal.monthlyContribution;
  return (
    <Link
      to={`/goals/${goal.id}`}
      className="flex flex-col gap-3.5 rounded-lg bg-ink-900 p-5 text-white"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-3">
          <GoalIcon goal={goal} />
          <span className="flex flex-col">
            <span className="text-h3">{goal.name}</span>
            <span className="text-caption text-ink-400">
              {joinDetails([goal.note, deadlineLabel(goal, uiLocale)])}
            </span>
          </span>
        </span>
        {goal.priority && (
          <Badge tone="accent">
            <Flame aria-hidden />
            {tr('أولوية')}
          </Badge>
        )}
      </span>
      <span className="tabular flex items-baseline gap-2.5">
        <span dir="ltr" className="text-number-xl">
          {formatAmount(goal.savedAmount)}
        </span>
        <span className="text-caption-medium text-ink-400">
          {tr('من')} {formatAmount(goal.targetAmount)} {currency('EGP')}
        </span>
      </span>
      <GoalBar goal={goal} size="lg" track="bg-ink-800" fill="bg-brand-400" />
      {monthly > 0 && goal.status !== 'DONE' && (
        <span className="text-caption-medium text-brand-400">
          {say(
            `حوّل ${formatAmount(monthly)} كل شهر وتوصل في الميعاد`,
            `Transfer ${formatAmount(monthly)} every month, on time`,
          )}
        </span>
      )}
    </Link>
  );
}

export function GoalRowsPhone({ goals }: { goals: Goal[] }) {
  return (
    <Card className="flex flex-col gap-5 p-5">
      {goals.map((goal) => (
        <Link key={goal.id} to={`/goals/${goal.id}`} className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between gap-3">
            <span className="text-body-strong">{goal.name}</span>
            <span dir="ltr" className="tabular text-caption text-ink-600">
              {formatAmount(goal.savedAmount)} / {formatAmount(goal.targetAmount)}
            </span>
          </span>
          <GoalBar goal={goal} />
        </Link>
      ))}
    </Card>
  );
}
