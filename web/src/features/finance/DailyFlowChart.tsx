import { ArrowDownLeft, ArrowUpRight, TrendingDown, TrendingUp } from 'lucide-react';
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

type DailyEntry = Dashboard['daily'][number];

const WIDTH = 600;
const HEIGHT = 160;
const PAD = 8;
const INCOME_COLOR = 'var(--color-brand-600)';
const SPENDING_COLOR = 'var(--color-danger-600)';

const linePath = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x},${y}`).join(' ');

/**
 * Income and spending running totals for the month. Time always runs left to right,
 * even on the right-to-left page, and the selected day's figures float over the chart.
 */
export function DailyFlowChart({
  daily,
  currency,
}: {
  daily: readonly DailyEntry[];
  currency: string;
}) {
  const { t, dates, dir } = useTranslation();
  const [active, setActive] = useState<number | null>(null);
  if (daily.length === 0) return null;

  const index = Math.min(active ?? daily.length - 1, daily.length - 1);
  const day = daily[index];
  if (!day) return null;
  const max = Math.max(1, ...daily.flatMap((entry) => [entry.income, entry.spending]));
  const xAt = (position: number) =>
    PAD + (position / Math.max(1, daily.length - 1)) * (WIDTH - PAD * 2);
  const yAt = (value: number) => PAD + (1 - value / max) * (HEIGHT - PAD * 2);
  const series = (key: 'income' | 'spending') =>
    daily.map((entry, position): [number, number] => [xAt(position), yAt(entry[key])]);
  const incomePoints = series('income');
  const spendingPoints = series('spending');

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = box.width > 0 ? (event.clientX - box.left) / box.width : 1;
    setActive(Math.round(Math.min(1, Math.max(0, ratio)) * (daily.length - 1)));
  };
  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (delta === undefined) return;
    event.preventDefault();
    setActive(Math.min(daily.length - 1, Math.max(0, index + delta)));
  };
  const left = (xAt(index) / WIDTH) * 100;

  return (
    <div className="flex flex-col gap-3" data-testid="daily-flow-chart">
      <div
        dir="ltr"
        role="slider"
        tabIndex={0}
        aria-label={t('الدخل والصرف يوم بيوم')}
        aria-valuemin={1}
        aria-valuemax={daily.length}
        aria-valuenow={index + 1}
        aria-valuetext={dates.keyLong(day.date)}
        onPointerMove={pick}
        onPointerEnter={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onPointerUp={() => setActive(null)}
        onPointerCancel={() => setActive(null)}
        onKeyDown={step}
        onBlur={() => setActive(null)}
        className="relative h-[140px] w-full touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden
          className="size-full overflow-visible"
        >
          {[0.25, 0.5, 0.75].map((fraction) => (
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
          {(
            [
              [spendingPoints, SPENDING_COLOR],
              [incomePoints, INCOME_COLOR],
            ] as const
          ).map(([points, color]) => (
            <path
              key={color}
              d={linePath(points)}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {active !== null && (
          <span
            aria-hidden
            className="absolute inset-y-0 w-px -translate-x-1/2 bg-ink-400/60"
            style={{ left: `${left}%` }}
          />
        )}
        {active !== null &&
          (
            [
              ['income', INCOME_COLOR],
              ['spending', SPENDING_COLOR],
            ] as const
          ).map(([key, color]) => (
            <span
              key={key}
              aria-hidden
              className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg-surface"
              style={{
                left: `${left}%`,
                top: `${(yAt(day[key]) / HEIGHT) * 100}%`,
                backgroundColor: color,
              }}
            />
          ))}
        {active !== null && (
          <div
            aria-live="polite"
            data-testid="daily-flow-readout"
            dir={dir}
            className="pointer-events-none absolute z-10 w-[min(220px,calc(100%-16px))] rounded-md border border-line-default bg-bg-surface/95 p-3 shadow-float backdrop-blur-sm"
            style={{
              left: `clamp(110px, ${left}%, calc(100% - 110px))`,
              top: `clamp(4px, calc(${(yAt(day.income) / HEIGHT) * 100}% + 8px), calc(100% - 106px))`,
              transform: 'translateX(-50%)',
            }}
          >
            <p className="mb-1 text-caption-medium text-ink-800">{dates.keyLong(day.date)}</p>
            <dl className="grid gap-1 text-caption">
              <Figure
                label={t('الدخل')}
                icon={<ArrowDownLeft aria-hidden className="size-4" />}
                tone="text-brand-600"
              >
                <Money value={day.dayIncome} currency={currency} className="text-brand-600" />
              </Figure>
              <Figure
                label={t('الصرف')}
                icon={<ArrowUpRight aria-hidden className="size-4" />}
                tone="text-danger-600"
              >
                <Money value={day.daySpending} currency={currency} className="text-danger-600" />
              </Figure>
              <Figure
                label={t('الصافي')}
                icon={
                  day.dayNet < 0 ? (
                    <TrendingDown aria-hidden className="size-4" />
                  ) : (
                    <TrendingUp aria-hidden className="size-4" />
                  )
                }
                tone={day.dayNet < 0 ? 'text-danger-600' : 'text-brand-600'}
              >
                <Money value={day.dayNet} signed currency={currency} />
              </Figure>
            </dl>
          </div>
        )}
      </div>
      <div dir="ltr" className="flex justify-between text-micro text-ink-600">
        <span>{dates.key(daily[0]?.date ?? day.date)}</span>
        <span>{dates.key(daily.at(-1)?.date ?? day.date)}</span>
      </div>
    </div>
  );
}

function Figure({
  label,
  icon,
  tone,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className={cn('flex items-center gap-1 text-caption-medium', tone)}>
        {icon}
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
