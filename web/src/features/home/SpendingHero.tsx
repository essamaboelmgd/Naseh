import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AreaChart } from '@/features/finance/AreaChart';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { formatCount, formatShortDate } from '@/lib/format';

function Change({ percent }: { percent: number | null }) {
  if (percent === null) return <span>أول شهر بنقارنه</span>;
  if (percent === 0) return <span>زي الشهر اللي فات بالظبط</span>;
  const up = percent > 0;
  const Icon = up ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-4" aria-hidden />
      {up ? 'أكتر' : 'أقل'} بـ{formatCount(Math.abs(percent))}٪ من نفس الوقت الشهر اللي فات
    </span>
  );
}

export function SpendingHero({ dashboard }: { dashboard: Dashboard }) {
  const { spending, period, daily, currency } = dashboard;
  return (
    <section
      aria-label="صرفك الشهر ده"
      className="relative overflow-hidden rounded-lg bg-brand-500 p-6 text-white lg:p-8"
    >
      <div className="relative flex flex-col gap-2">
        <p className="text-caption-medium text-white/80">صرفت من {formatShortDate(period.start)}</p>
        <Money value={spending.total} currency={currency} size="xl" />
        <p className="text-caption text-white/85">
          <Change percent={spending.changePercent} />
        </p>
      </div>
      <AreaChart
        variant="onBrand"
        className="mt-6 h-28 lg:h-36"
        values={daily.map((day) => day.spending)}
        slots={Math.round(
          (new Date(period.end).getTime() - new Date(period.start).getTime()) / 86_400_000,
        )}
        label={`الصرف اليومي من ${formatShortDate(period.start)}`}
      />
      <div dir="ltr" className="mt-2 flex justify-between text-micro text-white/70">
        <span>{formatShortDate(period.start)}</span>
        <span>{formatShortDate(period.end)}</span>
      </div>
    </section>
  );
}
