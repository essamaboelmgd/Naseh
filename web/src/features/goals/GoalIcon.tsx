import { IconBadge } from '@/features/finance/icons';
import type { Goal } from '@/lib/api/client';
import { GOAL_ICONS } from './goal-visuals';

export function GoalIcon({
  goal,
  size,
}: {
  goal: Pick<Goal, 'icon' | 'tone'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  return <IconBadge icon={GOAL_ICONS[goal.icon]} tone={goal.tone} size={size ?? 'md'} />;
}
