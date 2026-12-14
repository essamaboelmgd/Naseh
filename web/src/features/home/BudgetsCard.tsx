import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/ui/Card';
import { BudgetBar } from '@/features/budgets/BudgetBar';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';

export function BudgetsCard({ budgets }: { budgets: Dashboard['budgets'] }) {
  return (
    <Card className="p-6">
      <CardHeader
        title="الميزانيات"
        action={
          <Link to="/budgets" className="text-caption-medium text-brand-600 hover:underline">
            {budgets.length > 0 ? 'الكل' : 'ضيف ميزانية'}
          </Link>
        }
      />
      {budgets.length === 0 ? (
        <p className="mt-4 text-body text-ink-600">حط حد لفئة وهتشوف هنا فاضل كام.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-5">
          {budgets.map((budget) => (
            <li key={budget.id} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <Link to={`/budgets/${budget.id}`} className="truncate text-body-strong">
                  {budget.name}
                </Link>
                <span className="flex items-baseline gap-1 text-caption text-ink-600">
                  <Money value={budget.spent} /> / <Money value={budget.amount} />
                </span>
              </div>
              <BudgetBar budget={budget} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
