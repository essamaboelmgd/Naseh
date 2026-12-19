import { useTranslation } from '@/lib/i18n/useTranslation';
import { Sparkles } from 'lucide-react';
import type { FinancialPlan } from '@/lib/api/client';

export function InsightCards({ insights }: { insights: FinancialPlan['insights'] }) {
  const { t: tr } = useTranslation();
  if (insights.length === 0) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {insights.map((insight) => (
        <section key={insight.code} className="flex flex-col gap-2.5 rounded-md bg-brand-50 p-4">
          <h2 className="flex items-center gap-2 text-h3">
            <span className="grid size-[30px] place-items-center rounded-xs bg-brand-500 text-white">
              <Sparkles className="size-4" aria-hidden />
            </span>
            {tr('ناصح بيقولك')}
          </h2>
          <p className="text-body">{insight.text}</p>
        </section>
      ))}
    </div>
  );
}
