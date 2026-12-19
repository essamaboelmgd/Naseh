import { useTranslation } from '@/lib/i18n/useTranslation';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Budget } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount, formatPiastres, formatWholeAmount } from '@/lib/format';
import type { Totals } from './budget-totals';

function overNote(over: Budget[]) {
  const [first] = over;
  if (!first) return 'كله ماشي تمام';
  if (over.length === 1) return `${first.name} بـ ${formatPiastres(-first.remaining)}`;
  return over.map((budget) => budget.name).join('، ');
}

export function BudgetsSummary({ totals }: { totals: Totals }) {
  const { t: tr } = useTranslation();
  const exceeded = totals.remaining < 0;
  return (
    <StatGrid>
      <StatPanel label={tr('الميزانية الكلية')}>
        <Money value={totals.budgeted} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel label={tr('صرفت')} note={`${formatCount(totals.percent)}% من الميزانية`}>
        <Money value={totals.spent} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel
        label={exceeded ? tr('زيادة') : tr('فاضل')}
        noteClassName={exceeded ? 'text-danger-500' : 'text-brand-600'}
        note={
          exceeded
            ? undefined
            : totals.perDay > 0 && `يعني ${formatWholeAmount(totals.perDay)} ج.م في اليوم`
        }
      >
        <Money
          value={Math.abs(totals.remaining)}
          size="l"
          className={cn('gap-1.5', exceeded ? 'text-danger-500' : 'text-brand-600')}
        />
      </StatPanel>
      <StatPanel
        label={tr('عدّى الحد')}
        noteClassName={totals.over.length > 0 ? 'text-danger-500' : 'text-brand-600'}
        note={overNote(totals.over)}
      >
        <p
          className={cn(
            'tabular flex items-baseline gap-1.5 text-number-l',
            totals.over.length > 0 && 'text-danger-500',
          )}
        >
          {formatCount(totals.over.length)} فئة
        </p>
      </StatPanel>
    </StatGrid>
  );
}
