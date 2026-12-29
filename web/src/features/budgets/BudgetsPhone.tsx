import { useTranslation } from '@/lib/i18n/useTranslation';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import type { Budget } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatWholeAmount } from '@/lib/format';
import { BudgetBar } from './BudgetBar';
import { BudgetIcon } from './BudgetIcon';
import type { Totals } from './budget-totals';
import { daysRemainingLabel } from './budget-status';

const WHITE_FAINT = 'text-white/85';

/** Phone hero: what the month's budgets add up to, in the shape of the accounts hero. */
export function BudgetsHero({
  totals,
  month,
  daysLeft,
}: {
  totals: Totals;
  month: string;
  daysLeft: number | null;
}) {
  const { t: tr, locale: uiLocale } = useTranslation();
  return (
    <section
      aria-label={`${tr('ميزانية')} ${month}`}
      className="bg-hero flex flex-col items-start gap-2.5 rounded-[24px] p-[18px] text-white"
    >
      <div className="flex w-full min-w-0 items-start gap-2">
        <p className={cn('min-w-0 flex-1 text-body', WHITE_FAINT)}>
          {tr('صرفت من ميزانية')} {month}
        </p>
        {daysLeft !== null && (
          <span className="flex shrink-0 items-center whitespace-nowrap rounded-pill bg-white/20 px-2.5 py-[5px] text-caption-medium">
            {daysRemainingLabel(daysLeft, uiLocale)}
          </span>
        )}
      </div>
      <div className="flex items-end gap-2">
        <p className="tabular flex items-end gap-1.5">
          <span dir="ltr" className="text-number-xl tracking-[-0.02em]">
            {formatAmount(totals.spent)}
          </span>
          <span className={cn('text-caption-medium', WHITE_FAINT)}>{tr('ج.م')}</span>
        </p>
        <span className={cn('tabular text-body-strong', WHITE_FAINT)}>
          {tr('من')} {formatAmount(totals.budgeted)}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-pill bg-white/25">
        <div
          className="h-full rounded-pill bg-white"
          style={{ width: `${Math.min(100, totals.percent)}%` }}
        />
      </div>
      {totals.perDay > 0 && (
        <p className={cn('text-caption-medium', WHITE_FAINT)}>
          {tr('يومي: تقدر تصرف')} {formatWholeAmount(totals.perDay)} {tr('ج.م')}{' '}
          {tr('لحد آخر الشهر')}
        </p>
      )}
    </section>
  );
}

/** One list of the budgets, the most used first, as the phone frame shows them. */
export function BudgetRows({ budgets }: { budgets: Budget[] }) {
  const sorted = [...budgets].sort((a, b) => b.percent - a.percent);
  return (
    <Card className="p-4">
      <ul className="flex flex-col gap-4">
        {sorted.map((budget) => (
          <li key={budget.id}>
            <Link to={`/budgets/${budget.id}`} className="flex items-center gap-3">
              <BudgetIcon budget={budget} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-body-strong">{budget.name}</span>
                  <span
                    className={cn(
                      'tabular text-caption-medium',
                      budget.status === 'OVER' ? 'text-danger-600' : 'text-ink-600',
                    )}
                  >
                    <bdi dir="ltr">
                      {formatAmount(budget.spent)} / {formatAmount(budget.amount)}
                    </bdi>
                  </span>
                </div>
                <BudgetBar budget={budget} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
