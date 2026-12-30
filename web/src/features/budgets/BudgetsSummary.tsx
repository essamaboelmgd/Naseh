import { useTranslation } from '@/lib/i18n/useTranslation';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import type { Budget } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount, formatPiastres, formatWholeAmount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { CATEGORY_NOUN, countNoun } from '@/lib/plural';
import type { Totals } from './budget-totals';

function overNote(over: Budget[], tr: (text: string) => string, currency: string) {
  const [first] = over;
  if (!first) return tr('كله ماشي تمام');
  if (over.length === 1)
    return `${first.name} ${tr('بـ')} ${formatPiastres(-first.remaining, currency)}`;
  return over.map((budget) => budget.name).join(say('، ', ', '));
}

export function BudgetsSummary({ totals }: { totals: Totals }) {
  const { t: tr, currency } = useTranslation();
  const exceeded = totals.remaining < 0;
  return (
    <StatGrid>
      <StatPanel label={tr('الميزانية الكلية')}>
        <Money value={totals.budgeted} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel label={tr('صرفت')} note={`${formatCount(totals.percent)}% ${tr('من الميزانية')} `}>
        <Money value={totals.spent} size="l" className="gap-1.5" />
      </StatPanel>
      <StatPanel
        label={exceeded ? tr('زيادة') : tr('فاضل')}
        noteClassName={exceeded ? 'text-danger-600' : 'text-brand-600'}
        note={
          exceeded
            ? undefined
            : totals.perDay > 0 &&
              `${tr('يعني')} ${formatWholeAmount(totals.perDay)} ${tr('ج.م')} ${tr('في اليوم')}`
        }
      >
        <Money
          value={Math.abs(totals.remaining)}
          size="l"
          className={cn('gap-1.5', exceeded ? 'text-danger-600' : 'text-brand-600')}
        />
      </StatPanel>
      <StatPanel
        label={tr('عدّى الحد')}
        noteClassName={totals.over.length > 0 ? 'text-danger-600' : 'text-brand-600'}
        note={overNote(totals.over, tr, currency('EGP'))}
      >
        <p
          className={cn(
            'tabular flex items-baseline gap-1.5 text-number-l',
            totals.over.length > 0 && 'text-danger-600',
          )}
        >
          {totals.over.length === 0 ? tr('ولا فئة') : countNoun(totals.over.length, CATEGORY_NOUN)}
        </p>
      </StatPanel>
    </StatGrid>
  );
}
