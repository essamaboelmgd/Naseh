import { useTranslation } from '@/lib/i18n/useTranslation';
import { Card, CardHeader } from '@/components/ui/Card';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { IconBadge } from '@/features/finance/icons';
import { Money } from '@/features/finance/Money';
import { categoryLabel } from '@/features/finance/labels';
import type { Dashboard } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

const BAR_TONES: Record<string, string> = {
  green: 'bg-brand-500',
  blue: 'bg-info-500',
  orange: 'bg-orange-500',
  amber: 'bg-warning-500',
  pink: 'bg-pink-500',
  violet: 'bg-violet-500',
  teal: 'bg-teal-500',
  red: 'bg-danger-500',
  gray: 'bg-ink-400',
};

export function TopCategories({ dashboard }: { dashboard: Dashboard }) {
  const { t: tr, locale } = useTranslation();
  const entries = dashboard.topCategories;
  return (
    <Card className="p-5">
      <CardHeader title={tr('صرفت على إيه')} description={tr('أكبر الفئات الشهر ده')} />
      {entries.length === 0 ? (
        <p className="mt-6 text-body text-ink-600">
          {tr('لما تسجّل مصروفات هتظهر هنا مقسمة على الفئات.')}
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-5">
          {entries.map(({ category, total, share }) => (
            <li key={category.id} className="flex items-center gap-3">
              <IconBadge icon={CATEGORY_ICONS[category.icon]} tone={category.tone} size="sm" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-body-strong">
                    {categoryLabel(category, locale)}
                  </span>
                  <Money value={total} currency={dashboard.currency} />
                </div>
                <div
                  className="h-1.5 overflow-hidden rounded-pill bg-bg-soft"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={share}
                  aria-label={`${categoryLabel(category, locale)} ${formatCount(share)}%`}
                >
                  <div
                    className={`h-full rounded-pill ${BAR_TONES[category.tone] ?? 'bg-ink-400'}`}
                    style={{ width: `${Math.max(2, share)}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
