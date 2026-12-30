import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface ChartSeries {
  label: string;
  tone: 'brand' | 'ink';
}

export interface ChartPoint {
  key: string;
  label: string;
  values: readonly number[];
}

const TONES = { brand: 'bg-brand-500', ink: 'bg-ink-400' } as const;
const FULL = 100;
const MIN_VISIBLE = 4;

/** Columns over time. The same figures sit in a table for screen readers. */
export function ColumnChart({
  title,
  series,
  points,
  show,
}: {
  title: string;
  series: readonly ChartSeries[];
  points: readonly ChartPoint[];
  show: (value: number) => string;
}) {
  const { t } = useTranslation();
  const max = Math.max(1, ...points.flatMap((point) => point.values));
  const first = points[0];
  const last = points.at(-1);
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-center justify-between gap-3 text-caption text-ink-600">
        <span className="flex flex-wrap gap-4">
          {series.map((item) => (
            <span key={item.label} className="flex items-center gap-2">
              <span className={cn('size-2.5 rounded-full', TONES[item.tone])} aria-hidden />
              {item.label}
            </span>
          ))}
        </span>
        <span>{`${t('أعلى قيمة')} ${show(max)}`}</span>
      </figcaption>
      <div
        dir="ltr"
        aria-hidden
        className="flex h-44 items-end gap-px border-b border-line-default sm:gap-[3px]"
      >
        {points.map((point, index) => (
          <div
            key={point.key}
            className="group relative flex h-full min-w-0 flex-1 items-end gap-px hover:bg-bg-soft"
          >
            {point.values.map((value, order) => (
              <span
                key={series[order]?.label}
                className={cn('flex-1 rounded-t-[4px]', TONES[series[order]?.tone ?? 'brand'])}
                style={{
                  height: `${value <= 0 ? 0 : Math.max(MIN_VISIBLE, (value / max) * FULL)}%`,
                }}
              />
            ))}
            <span
              dir="auto"
              className={cn(
                'pointer-events-none absolute top-0 z-10 hidden rounded-[8px] bg-ink-900 px-3 py-2 text-caption whitespace-nowrap text-white group-hover:block',
                index < points.length / 2 ? 'left-0' : 'right-0',
              )}
            >
              <span className="block text-caption-medium">{point.label}</span>
              {point.values.map((value, order) => (
                <span key={series[order]?.label} className="block">
                  {`${series[order]?.label ?? ''}: ${show(value)}`}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
      {first && last && (
        <div aria-hidden dir="ltr" className="flex justify-between text-caption text-ink-600">
          <span>{first.label}</span>
          <span>{last.label}</span>
        </div>
      )}
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead>
            <tr>
              <th scope="col">{t('التاريخ')}</th>
              {series.map((item) => (
                <th key={item.label} scope="col">
                  {item.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.key}>
                <th scope="row">{point.label}</th>
                {point.values.map((value, order) => (
                  <td key={series[order]?.label}>{show(value)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
