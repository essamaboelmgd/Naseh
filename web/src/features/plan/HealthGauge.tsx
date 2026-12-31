import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HealthScore } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { BAND_COLORS, LABEL_TEXT, deltaText } from './plan-text';

const RADIUS = 90;
const CENTER = 100;

const point = (fraction: number): [number, number] => {
  const angle = Math.PI * (1 - fraction);
  return [CENTER + RADIUS * Math.cos(angle), CENTER - RADIUS * Math.sin(angle)];
};

const arc = (from: number, to: number) => {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  return `M${x1},${y1} A${RADIUS},${RADIUS} 0 0 1 ${x2},${y2}`;
};

/** The score on its dark card: a half ring on desktop, five coloured bands on phones. */
export function HealthCard({ health }: { health: HealthScore }) {
  const { t: tr, locale } = useTranslation();
  const score = health.score;
  const fraction = Math.min(1, Math.max(0, (score ?? 0) / 100));
  const delta = deltaText(health.delta, locale);
  const note = [delta, health.nextStep?.message].filter(Boolean).join(' · ');
  const tone = health.label ? LABEL_TEXT[health.label] : 'text-ink-400';

  return (
    <section
      data-tour="plan"
      aria-label={tr('صحتك المالية')}
      className="flex min-w-0 flex-col rounded-lg bg-ink-900 p-6 text-white max-lg:gap-4 lg:items-center lg:justify-end lg:px-8 lg:pb-8"
    >
      <div className="hidden lg:block">
        <svg
          viewBox="0 0 200 110"
          className="h-[110px] w-[200px]"
          role="img"
          aria-label={tr('مؤشر الصحة')}
        >
          <path d={arc(0, 1)} fill="none" stroke="#2A2F37" strokeWidth={14} strokeLinecap="round" />
          {score !== null && fraction > 0 && (
            <path
              d={arc(0, fraction)}
              fill="none"
              stroke="#22D493"
              strokeWidth={14}
              strokeLinecap="round"
            />
          )}
        </svg>
      </div>
      <div className="flex flex-col gap-2 lg:items-center">
        <div className="flex items-start justify-between gap-3 lg:hidden">
          <p className="text-caption-medium text-ink-400">{tr('صحتك المالية')}</p>
          {delta && (
            <Badge tone="brand">
              <ArrowUpRight aria-hidden />
              {delta}
            </Badge>
          )}
        </div>
        <p className="tabular flex items-baseline gap-2">
          <bdi dir="ltr" className="flex items-baseline gap-2">
            <span className="text-number-xl max-lg:text-[48px]">
              {score === null ? '—' : formatCount(score)}
            </span>
            <span className={cn('text-h3 text-ink-400', tone)}>/ 100</span>
          </bdi>
          {health.labelText && (
            <span className={cn('text-h3 lg:hidden', tone)}>· {health.labelText}</span>
          )}
        </p>
        {health.labelText && (
          <p className="hidden text-h3 lg:block">
            {tr('صحتك المالية')}: {health.labelText}
          </p>
        )}
        {note && <p className="hidden text-caption text-ink-400 lg:block">{note}</p>}
      </div>
      <div className="flex gap-1.5 lg:hidden" aria-hidden>
        {BAND_COLORS.map((color, index) => (
          <span
            key={color}
            className={cn(
              'h-2 flex-1 rounded-pill',
              score !== null && score >= index * 20 ? color : 'bg-ink-800',
            )}
          />
        ))}
      </div>
      {health.nextStep && (
        <p className="text-caption text-ink-400 lg:hidden">{health.nextStep.message}</p>
      )}
    </section>
  );
}
