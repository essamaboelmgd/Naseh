import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card } from '@/components/ui/Card';
import { SectionHeader } from '@/features/home/SectionHeader';
import { categoryName, categoryLabel } from '@/features/finance/labels';
import type { Dashboard } from '@/lib/api/client';
import { formatAmount, formatCount } from '@/lib/format';

const SIZE = 200;
const STROKE = 26;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 5;
const NAMED_SLICES = 4;

/** One colour per rank, as the design draws them. */
const SLICE_COLORS = [
  'var(--color-warning-500)',
  'var(--color-danger-500)',
  'var(--color-pink-600)',
  'var(--color-violet-600)',
  'var(--color-ink-400)',
];

interface Slice {
  key: string;
  name: string;
  total: number;
  percent: number;
  categoryKey?: string | null;
}

/** The biggest categories by name, everything else together as «الباقي». */
function slicesOf(dashboard: Dashboard): Slice[] {
  const named = dashboard.topCategories
    .slice(0, NAMED_SLICES)
    .map(({ category, total, share }) => ({
      key: category.id,
      name: categoryName(category),
      categoryKey: category.key,
      total,
      percent: share,
    }));
  const rest = dashboard.spending.total - named.reduce((sum, slice) => sum + slice.total, 0);
  if (rest <= 0) return named;
  const percent = dashboard.spending.total > 0 ? (rest / dashboard.spending.total) * 100 : 0;
  return [...named, { key: 'rest', name: 'الباقي', total: rest, percent }];
}

export function SpendDonut({ dashboard, month }: { dashboard: Dashboard; month: string }) {
  const { t: tr, locale } = useTranslation();
  const slices = slicesOf(dashboard);
  const arcs = slices.reduce<{ slice: Slice; length: number; offset: number }[]>((acc, slice) => {
    const last = acc[acc.length - 1];
    const offset = last ? last.offset + last.length + GAP : GAP / 2;
    const length = Math.max(0, (slice.percent / 100) * CIRCUMFERENCE - GAP);
    return [...acc, { slice, length, offset }];
  }, []);

  return (
    <Card className="flex flex-col gap-4 p-5">
      <SectionHeader title={tr('صرفك راح فين')} action={month} />
      {slices.length === 0 ? (
        <p className="py-6 text-center text-body text-ink-600">{tr('لسه مصرفتش حاجة الشهر ده.')}</p>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="mx-auto size-[200px] -rotate-90"
            role="img"
            aria-label={tr('توزيع المصروفات على الفئات')}
          >
            {arcs.map(({ slice, length, offset }, index) => (
              <circle
                key={slice.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={SLICE_COLORS[index] ?? SLICE_COLORS[SLICE_COLORS.length - 1]}
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={-offset}
              />
            ))}
          </svg>
          <ul className="flex flex-col gap-4">
            {slices.map((slice, index) => (
              <li key={slice.key} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: SLICE_COLORS[index] }}
                />
                <span className="min-w-0 flex-1 truncate text-body">
                  {slice.key === 'rest'
                    ? tr(slice.name)
                    : categoryLabel({ key: slice.categoryKey ?? null, name: slice.name }, locale)}
                </span>
                <span dir="ltr" className="tabular text-body-strong">
                  {formatAmount(slice.total)} · {formatCount(Math.round(slice.percent))}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
