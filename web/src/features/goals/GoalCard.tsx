import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { GoalBar } from './GoalBar';
import { GoalIcon } from './GoalIcon';
import { deadlineLabel, yearOf } from './goal-text';
import { STATUS_BADGE_TONE, STATUS_LABEL } from './goal-visuals';

/** Behind goals read "متأخر · 2031": the year the planned contributions arrive. */
const footerDate = (goal: Goal, locale: 'ar' | 'en') =>
  goal.status === 'BEHIND' && goal.etaDate
    ? `${locale === 'en' ? 'Behind' : 'متأخر'} · ${yearOf(goal.etaDate)}`
    : deadlineLabel(goal, locale);

export function GoalCard({ goal }: { goal: Goal }) {
  const { t: tr, locale, currency } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <Link to={`/goals/${goal.id}`} className="flex min-w-0 items-center gap-3">
          <GoalIcon goal={goal} />
          <span className="truncate text-h3">{goal.name}</span>
        </Link>
        <Badge tone={STATUS_BADGE_TONE[goal.status]}>{tr(STATUS_LABEL[goal.status])}</Badge>
      </div>
      <p className="tabular flex items-baseline gap-2">
        <span dir="ltr" className="text-number-m">
          {formatAmount(goal.savedAmount)}
        </span>
        <span dir="ltr" className="text-caption text-ink-600">
          {tr('من')} {formatAmount(goal.targetAmount)}
        </span>
      </p>
      <GoalBar goal={goal} />
      <div className="flex items-center justify-between gap-2 text-caption">
        <span className="text-ink-600">
          {goal.monthlyContribution > 0
            ? `${formatAmount(goal.monthlyContribution)} ${currency('EGP')} ${tr('في الشهر')}`
            : tr('من غير تحويل شهري')}
        </span>
        <span className="text-caption-medium">{footerDate(goal, locale)}</span>
      </div>
    </Card>
  );
}
