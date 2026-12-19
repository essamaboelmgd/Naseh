import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import { currencyLabel } from '@/features/finance/labels';
import type { GoalList } from '@/lib/api/client';
import { formatAmount, formatCount } from '@/lib/format';

type Summary = GoalList['summary'];

const WIDTH = 360;
const HEIGHT = 84;
const PAD = 8;

/** The saved total over the last six months (solid) and the next six (dashed). */
function GoalsLine({ series }: { series: Summary['series'] }) {
  const { t: tr } = useTranslation();
  const values = series.map((point) => point.saved);
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const points = series.map((point, index): [number, number] => [
    PAD + (index / Math.max(1, series.length - 1)) * (WIDTH - PAD * 2),
    PAD + (1 - (point.saved - min) / (max - min)) * (HEIGHT - PAD * 2),
  ]);
  const firstProjected = series.findIndex((point) => point.projected);
  const split = firstProjected <= 0 ? points.length : firstProjected;
  const path = (slice: [number, number][]) =>
    slice.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x},${y}`).join(' ');
  const solid = points.slice(0, split);
  const dashed = points.slice(Math.max(0, split - 1));
  const last = points.at(-1);
  const first = solid[0];
  const edge = solid.at(-1);

  return (
    <div className="relative h-[84px] w-full" dir="ltr">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={tr('الأموال المحوّشة على 12 شهر')}
        className="size-full overflow-visible"
      >
        <defs>
          <linearGradient id="goals-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#0BA566" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#0BA566" stopOpacity={0} />
          </linearGradient>
        </defs>
        {first && edge && (
          <path
            d={`${path(solid)} L${edge[0]},${HEIGHT} L${first[0]},${HEIGHT} Z`}
            fill="url(#goals-area)"
          />
        )}
        <path
          d={path(solid)}
          fill="none"
          stroke="#0BA566"
          strokeWidth={2.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        {dashed.length > 1 && (
          <path
            d={path(dashed)}
            fill="none"
            stroke="#0BA566"
            strokeWidth={2.5}
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {last && (
        <span
          aria-hidden
          className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-brand-500 bg-white"
          style={{ left: `${(last[0] / WIDTH) * 100}%`, top: `${(last[1] / HEIGHT) * 100}%` }}
        />
      )}
    </div>
  );
}

export function GoalsChart({ summary }: { summary: Summary }) {
  const { t: tr } = useTranslation();
  return (
    <Card className="flex min-w-0 flex-col gap-2.5 p-6">
      <p className="text-caption text-ink-600">{tr('اتحوّش لحد دلوقتي')}</p>
      <p className="tabular flex items-baseline gap-2.5">
        <span dir="ltr" className="text-number-xl">
          {formatAmount(summary.totalSaved)}
        </span>
        <span className="text-body-strong text-ink-600">{currencyLabel('EGP')}</span>
      </p>
      <p className="text-body text-ink-600">
        %{formatCount(summary.percent)} · من {formatAmount(summary.totalTarget)} ج.م
      </p>
      <div className="mt-2 flex flex-1 flex-col justify-end">
        <GoalsLine series={summary.series} />
      </div>
      <p className="text-caption text-ink-400">{tr('الخط المتقطع = توقعك لو كمّلت كده')}</p>
    </Card>
  );
}
