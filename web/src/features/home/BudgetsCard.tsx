import { useTranslation } from '@/lib/i18n/useTranslation';
import { PiggyBank } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { BudgetBar } from '@/features/budgets/BudgetBar';
import { daysRemainingLabel } from '@/features/budgets/budget-status';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { IconBadge } from '@/features/finance/icons';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { daysUntil, formatAmount } from '@/lib/format';
import { SectionHeader } from './SectionHeader';

export function BudgetsCard({
  budgets,
  periodEnd,
}: {
  budgets: Dashboard['budgets'];
  periodEnd: string;
}) {
  const { t: tr, locale: uiLocale } = useTranslation();
  return (
    <Card className="flex flex-col gap-4 p-5">
      <SectionHeader
        title={tr('الميزانيات')}
        action={
          <Link to="/budgets">
            {budgets.length > 0
              ? daysRemainingLabel(daysUntil(periodEnd), uiLocale)
              : tr('ضيف ميزانية')}
          </Link>
        }
      />
      {budgets.length === 0 ? (
        <p className="text-body text-ink-600">{tr('حط حد لفئة وهتشوف هنا فاضل كام.')}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {budgets.map((budget) => {
            const category = budget.categories[0];
            return (
              <li key={budget.id} className="flex items-center gap-3">
                <IconBadge
                  icon={category ? CATEGORY_ICONS[category.icon] : PiggyBank}
                  tone={category?.tone ?? 'gray'}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link to={`/budgets/${budget.id}`} className="truncate text-body-strong">
                      {budget.name}
                    </Link>
                    <span
                      dir="ltr"
                      className={cn(
                        'tabular text-caption-medium',
                        budget.status === 'OVER' ? 'text-danger-500' : 'text-ink-600',
                      )}
                    >
                      {formatAmount(budget.spent)} / {formatAmount(budget.amount)}
                    </span>
                  </div>
                  <BudgetBar budget={budget} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
