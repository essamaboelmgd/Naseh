import type { ReactNode } from 'react';
import { formatPercent } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface RankedRow {
  key: string;
  label: string;
  value: number;
}

/** Largest first, each with its share of the whole: easier to compare than slices. */
export function RankedBars({
  rows,
  show,
  empty,
}: {
  rows: readonly RankedRow[];
  show: (value: number) => ReactNode;
  empty: string;
}) {
  const { t } = useTranslation();
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  if (total === 0) return <p className="text-body text-ink-600">{t(empty)}</p>;
  const sorted = [...rows].sort((left, right) => right.value - left.value);
  return (
    <ul className="flex flex-col gap-4">
      {sorted.map((row) => {
        const share = Math.round((row.value / total) * 100);
        return (
          <li key={row.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-4 text-body">
              <span className="min-w-0 break-words">{row.label}</span>
              <span className="flex shrink-0 items-baseline gap-3">
                <span className="tabular text-body-strong">{show(row.value)}</span>
                <span className="tabular w-10 text-end text-caption text-ink-600">
                  {formatPercent(share)}
                </span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-pill bg-bg-soft" aria-hidden>
              <div className="h-full rounded-pill bg-brand-500" style={{ width: `${share}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
