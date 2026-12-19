import { useTranslation } from '@/lib/i18n/useTranslation';
import { cn } from '@/lib/cn';
import { formatAmount, formatShortDate } from '@/lib/format';

interface Period {
  start: string;
  end: string;
  spent: number;
  amount: number;
}

export function HistoryBars({ periods }: { periods: readonly Period[] }) {
  const { t: tr } = useTranslation();
  const max = Math.max(1, ...periods.flatMap((period) => [period.spent, period.amount]));
  return (
    <figure className="flex flex-col gap-3">
      <div
        dir="ltr"
        className="flex h-40 items-end gap-3"
        role="img"
        aria-label={tr('آخر 6 فترات')}
      >
        {periods.map((period, index) => {
          const over = period.spent > period.amount;
          const current = index === periods.length - 1;
          return (
            <div key={period.start} className="relative flex h-full flex-1 flex-col justify-end">
              <span className="mb-1 text-center text-micro text-ink-600 tabular">
                {formatAmount(period.spent)}
              </span>
              <div
                className={cn(
                  'w-full rounded-t-[6px]',
                  over ? 'bg-danger-500' : 'bg-brand-400',
                  !current && 'opacity-60',
                )}
                style={{ height: `${Math.max(2, (period.spent / max) * 85)}%` }}
              />
              <div
                className="absolute inset-x-0 border-t-2 border-dashed border-ink-400"
                style={{ bottom: `${(period.amount / max) * 85}%` }}
                aria-hidden
              />
            </div>
          );
        })}
      </div>
      <figcaption dir="ltr" className="flex gap-3 text-center text-micro text-ink-400">
        {periods.map((period) => (
          <span key={period.start} className="flex-1">
            {formatShortDate(period.start)}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
