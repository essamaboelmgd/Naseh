import type { Goal } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { STATUS_BAR } from './goal-visuals';

const SIZES = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' };

/** The saved share of a goal, as the API's percent. `track` and `fill` override the light defaults. */
export function GoalBar({
  goal,
  size = 'md',
  track = 'bg-bg-soft',
  fill,
}: {
  goal: Pick<Goal, 'percent' | 'status' | 'name'>;
  size?: keyof typeof SIZES;
  track?: string;
  fill?: string;
}) {
  const width = Math.min(100, Math.max(goal.percent > 0 ? 2 : 0, goal.percent));
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, goal.percent)}
      aria-label={`${goal.name} ${formatCount(goal.percent)}%`}
      className={cn('overflow-hidden rounded-pill', track, SIZES[size])}
    >
      <div
        className={cn('h-full rounded-pill transition-[width]', fill ?? STATUS_BAR[goal.status])}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
