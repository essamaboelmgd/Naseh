import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import { formatShare } from '@/lib/format';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import type { DonutSlice } from './allocation';

const SIZE = 180;
const STROKE = 24;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 3.5;
const FULL = 10000;

function Ring({ slices }: { slices: readonly DonutSlice[] }) {
  const { t: tr } = useTranslation();
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={tr('توزيع أصولك')}
      className="size-[180px]"
    >
      {slices.map((slice, index) => {
        const length = (slice.shareBp / FULL) * CIRCUMFERENCE;
        const drawn = slices.length > 1 ? Math.max(0, length - GAP) : length;
        const start = slices
          .slice(0, index)
          .reduce((sum, previous) => sum + (previous.shareBp / FULL) * CIRCUMFERENCE, 0);
        return (
          <circle
            key={slice.key}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke={slice.color}
            strokeWidth={STROKE}
            strokeDasharray={`${drawn} ${CIRCUMFERENCE - drawn}`}
            strokeDashoffset={-start - GAP / 2}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        );
      })}
    </svg>
  );
}

/** "بتملك إيه": the share of each kind of asset, with the assets total in the corner. */
export function AllocationDonut({
  slices,
  assetsTotal,
}: {
  slices: readonly DonutSlice[];
  assetsTotal: number;
}) {
  const { t: tr } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  return (
    <Card className="flex flex-col gap-4 p-[22px]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h3">{tr('بتملك إيه')}</h2>
        <span dir="ltr" className="tabular text-caption-medium text-brand-600">
          {balance(assetsTotal)}
        </span>
      </div>
      {slices.length === 0 ? (
        <p className="py-10 text-center text-caption text-ink-600">
          {tr('ضيف أول أصل وهيظهر توزيعه هنا.')}
        </p>
      ) : (
        !hidden && (
          <>
            <div className="flex justify-center">
              <Ring slices={slices} />
            </div>
            <ul className="flex flex-col gap-4">
              {slices.map((slice) => (
                <li key={slice.key} className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="flex-1 text-body">{tr(slice.label)}</span>
                  <span dir="ltr" className="tabular text-body-strong">
                    {formatShare(slice.shareBp)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )
      )}
    </Card>
  );
}
