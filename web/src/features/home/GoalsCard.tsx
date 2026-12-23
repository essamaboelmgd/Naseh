import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { GoalBar } from '@/features/goals/GoalBar';
import type { Goal } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';

export function GoalsCard({ goals }: { goals: Goal[] }) {
  const { t: tr } = useTranslation();
  return (
    <section
      aria-label={tr('أهدافك')}
      className="flex flex-col gap-4 rounded-md bg-ink-900 p-5 text-white"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{tr('أهدافك')}</h2>
        <Link to="/goals" className="text-caption-medium text-accent-500">
          {goals.length > 0 ? tr('+ هدف') : tr('ضيف هدف')}
        </Link>
      </div>
      {goals.length === 0 ? (
        <p className="text-body text-ink-400">
          {tr('صندوق الطوارئ ومقدم العربية ومصيف الساحل: حدّد هدف وتابع وصلت لفين.')}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {goals.map((goal) => (
            <li key={goal.id} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <Link to={`/goals/${goal.id}`} className="text-body-strong">
                  {goal.name}
                </Link>
                <span dir="ltr" className="tabular text-caption text-ink-400">
                  {formatAmount(goal.savedAmount)} / {formatAmount(goal.targetAmount)}
                </span>
              </div>
              <GoalBar
                goal={goal}
                track="bg-ink-800"
                fill={goal.status === 'BEHIND' ? 'bg-accent-500' : 'bg-brand-400'}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
