import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { AreaChart } from '@/features/finance/AreaChart';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatCount } from '@/lib/format';

type View = 'spending' | 'income';

const TABS = [
  { view: 'spending', label: 'نظرة عامة' },
  { view: 'income', label: 'الدخل' },
] as const;

const LINKS = [
  { to: '/net-worth', label: 'صافي الثروة' },
  { to: '/recurring', label: 'المدفوعات' },
];

const tabClass = (active: boolean) =>
  cn(
    'flex items-center rounded-pill px-4 whitespace-nowrap',
    active
      ? 'h-[37px] bg-bg-surface text-body-strong text-brand-600'
      : 'h-[34px] text-caption-medium text-white hover:bg-white/10',
  );

export function HeroCard({ dashboard }: { dashboard: Dashboard }) {
  const { t: tr, dates, currency: currencyName, locale } = useTranslation();
  const [view, setView] = useState<View>('spending');
  const { period, daily, currency } = dashboard;
  const figures = dashboard[view];
  const title = tr(view === 'spending' ? 'صرفك الشهر ده' : 'دخلك الشهر ده');
  const last = daily.at(-1);

  return (
    <section
      aria-label={title}
      className="lg:bg-hero flex min-w-0 flex-col items-center gap-[18px] px-5 pt-6 pb-11 text-white lg:order-1 lg:items-start lg:gap-3.5 lg:rounded-lg lg:p-7"
    >
      <div className="flex max-w-full items-center gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.view}
            type="button"
            aria-pressed={view === tab.view}
            onClick={() => {
              setView(tab.view);
            }}
            className={tabClass(view === tab.view)}
          >
            {tr(tab.label)}
          </button>
        ))}
        {LINKS.map((link) => (
          <Link key={link.to} to={link.to} className={tabClass(false)}>
            {tr(link.label)}
          </Link>
        ))}
      </div>

      <div className="flex flex-col items-center gap-1.5 lg:items-start">
        <p className="text-body-strong text-white/85">{title}</p>
        <p className="tabular flex items-baseline gap-2.5 font-bold">
          <span dir="ltr" className="text-[48px] leading-[1.1] tracking-[-0.02em] lg:text-[64px]">
            {formatAmount(figures.total)}
          </span>
          <span className="text-h2 text-white/85">{currencyName(currency)}</span>
        </p>
        <Change
          percent={figures.changePercent}
          previous={dates.monthName(
            new Date(new Date(period.start).getTime() - 86_400_000).toISOString(),
          )}
        />
      </div>

      <AreaChart
        variant="onBrand"
        className="h-[96px] w-full lg:mt-auto lg:h-[150px]"
        values={daily.map((day) => day[view])}
        label={
          locale === 'en'
            ? `${title} by day from ${dates.shortDate(period.start)}`
            : `${title} يوم بيوم من ${dates.shortDate(period.start)}`
        }
      />
      <div className="flex w-full justify-between text-micro text-white lg:hidden">
        <span>{dates.shortDate(period.start)}</span>
        {last && <span>{dates.shortDate(last.date)}</span>}
      </div>
    </section>
  );
}

function Change({ percent, previous }: { percent: number | null; previous: string }) {
  const { t: tr, locale } = useTranslation();
  const Icon = percent !== null && percent > 0 ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-[5px] text-caption-medium">
      {percent === null ? (
        tr('أول شهر بنقارنه')
      ) : percent === 0 ? (
        locale === 'en' ? (
          `Same as ${previous}`
        ) : (
          `زي ${previous} بالظبط`
        )
      ) : (
        <>
          <Icon className="size-3.5" aria-hidden />
          {formatCount(Math.abs(percent))}% {percent > 0 ? tr('أكتر') : tr('أقل')} {tr('من')}{' '}
          {previous}
        </>
      )}
    </span>
  );
}
