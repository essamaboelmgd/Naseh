import { useId, useState, type PointerEvent } from 'react';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/format';

interface AreaChartProps {
  values: readonly number[];
  /** "onBrand" draws white on the green hero card; "brand" draws green on white. */
  variant?: 'onBrand' | 'brand' | 'onDark';
  label: string;
  className?: string;
  /** How many points the full x axis holds; fewer values stop part of the way across. */
  slots?: number;
  /** Fit the vertical scale to the observed values. */
  fitValues?: boolean;
  grid?: boolean;
  positions?: readonly number[];
}

const WIDTH = 600;
const HEIGHT = 160;
const PAD = 8;

function smoothPath(points: readonly [number, number][]) {
  if (points.length === 0) return '';
  const [first, ...rest] = points;
  if (!first) return '';
  let path = `M${first[0]},${first[1]}`;
  let previous = first;
  for (const point of rest) {
    const midX = (previous[0] + point[0]) / 2;
    path += ` C${midX},${previous[1]} ${midX},${point[1]} ${point[0]},${point[1]}`;
    previous = point;
  }
  return path;
}

const STROKES = { onBrand: '#FFFFFF', brand: '#0BA566', onDark: '#22D493' };

export function AreaChart({
  values,
  variant = 'brand',
  label,
  className,
  slots,
  fitValues = false,
  grid = false,
  positions,
}: AreaChartProps) {
  const gradientId = useId();
  const [active, setActive] = useState<number | null>(null);
  const series = values.length === 1 && !positions ? [values[0] ?? 0, values[0] ?? 0] : values;
  const low = Math.min(...series);
  const high = Math.max(...series);
  const padding = Math.max((high - low) * 0.2, Math.abs(high) * 0.01, 1);
  const min = fitValues && series.length ? low - padding : Math.min(0, ...series);
  const max = fitValues && series.length ? high + padding : Math.max(1, ...series);
  const points = series.map((value, index): [number, number] => [
    PAD +
      (positions?.[index] ?? index / Math.max(1, Math.max(slots ?? 0, series.length) - 1)) *
        (WIDTH - PAD * 2),
    PAD + (1 - (value - min) / (max - min)) * (HEIGHT - PAD * 2),
  ]);
  const line = smoothPath(points);
  const last = points.at(-1);
  const stroke = STROKES[variant];
  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width ? (event.clientX - box.left) / box.width : 0;
    setActive(Math.min(series.length - 1, Math.max(0, Math.round(ratio * (series.length - 1)))));
  };
  const activePoint = active === null ? null : points[active];

  return (
    <div
      className={cn('relative h-32 w-full touch-pan-y', className)}
      dir="ltr"
      onPointerEnter={pick}
      onPointerMove={pick}
      onPointerDown={pick}
      onPointerLeave={() => setActive(null)}
      onPointerUp={() => setActive(null)}
      onPointerCancel={() => setActive(null)}
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
        className="size-full overflow-visible"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={variant === 'onBrand' ? 0.3 : 0.18} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        {grid &&
          [0.25, 0.5, 0.75].map((fraction) => (
            <line
              key={fraction}
              x1={PAD}
              x2={WIDTH - PAD}
              y1={HEIGHT * fraction}
              y2={HEIGHT * fraction}
              stroke="currentColor"
              className="text-line-default"
              strokeDasharray="4 5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        {last && (
          <>
            {points.length > 1 && (
              <path
                d={`${line} L${last[0]},${HEIGHT} L${PAD},${HEIGHT} Z`}
                fill={`url(#${gradientId})`}
              />
            )}
            <path
              d={line}
              fill="none"
              stroke={stroke}
              strokeWidth={2.5}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>
      {activePoint && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-px bg-current opacity-40"
            style={{ left: `${(activePoint[0] / WIDTH) * 100}%` }}
          />
          <span
            role="tooltip"
            className={cn(
              'pointer-events-none absolute top-1 rounded-sm px-2 py-1 text-caption shadow-float',
              variant === 'onBrand' ? 'bg-bg-surface text-brand-600' : 'bg-ink-900 text-white',
            )}
            style={{
              left: `clamp(24px, ${(activePoint[0] / WIDTH) * 100}%, calc(100% - 24px))`,
              transform: 'translateX(-50%)',
            }}
          >
            {formatAmount(series[active ?? 0] ?? 0)}
          </span>
        </>
      )}
      {last && (
        <span
          aria-hidden
          className={cn(
            'absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px]',
            variant === 'onBrand' ? 'border-white bg-brand-500' : 'bg-white',
          )}
          style={{
            left: `${(last[0] / WIDTH) * 100}%`,
            top: `${(last[1] / HEIGHT) * 100}%`,
            borderColor: variant === 'onBrand' ? undefined : stroke,
          }}
        />
      )}
    </div>
  );
}
