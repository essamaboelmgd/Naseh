import { PiggyBank } from 'lucide-react';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { IconBadge } from '@/features/finance/icons';
import type { Budget } from '@/lib/api/client';

/** The first category's icon stands for the whole budget. */
export function BudgetIcon({ budget }: { budget: Pick<Budget, 'categories'> }) {
  const category = budget.categories[0];
  return (
    <IconBadge
      icon={category ? CATEGORY_ICONS[category.icon] : PiggyBank}
      tone={category?.tone ?? 'gray'}
    />
  );
}
