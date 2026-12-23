import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AreaChart } from '@/features/finance/AreaChart';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatCount } from '@/lib/format';
import { useBalancesHidden } from '@/features/settings/preferences';
import { DailyOverview } from './DailyOverview';

type View = 'overview' | 'spending' | 'income';

const TABS = [
  { view: 'overview', label: 'نظرة عامة' },
  { view: 'spending', label: 'الصرف' },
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
  const [view, setView] = useState<View>('overview');
  const hidden = useBalancesHidden();
  const { period, daily, currency } = dashboard;
  const overview = view === 'overview';
  const total = overview ? dashboard.safeToSpend.availableToday : dashboard[view].total;
  const title = tr(
    overview ? 'تقدر تصرف النهارده' : view === 'spending' ? 'صرفك الشهر ده' : 'دخلك الشهر ده',
  );
  const trend = daily.map((day) => day[overview ? 'spending' : view]);
  const last = daily.at(-1);

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col items-center gap-[18px] rounded-lg bg-linear-to-br from-brand-400 to-brand-600 px-5 pt-6 pb-8 text-white lg:items-start lg:gap-3.5 lg:p-7"
    >
      <div className="flex w-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
            {hidden ? '••••' : formatAmount(total)}
          </span>
          <span className="text-h2 text-white/85">{currencyName(currency)}</span>
        </p>
        {!hidden && overview && (
          <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            <Flow icon={<ArrowDownLeft className="size-3.5" aria-hidden />} label={tr('الدخل')}>
              {formatAmount(dashboard.income.total)}
            </Flow>
            <Flow icon={<ArrowUpRight className="size-3.5" aria-hidden />} label={tr('الصرف')}>
              {formatAmount(dashboard.spending.total)}
            </Flow>
          </div>
        )}
        {!hidden && view !== 'overview' && (
          <Change
            percent={dashboard[view].changePercent}
            previous={dates.monthName(
              new Date(new Date(period.start).getTime() - 86_400_000).toISOString(),
            )}
          />
        )}
      </div>

      {!hidden && daily.length > 0 && (
        <AreaChart
          variant="onBrand"
          className="h-[96px] w-full lg:mt-auto lg:h-[150px]"
          values={trend}
          label={
            locale === 'en'
              ? 'Spending, running total by day'
              : 'الصرف، الإجمالي المتراكم يوم بيوم'
          }
        />
      )}
      {!hidden && daily.length > 0 && (
        <div dir="ltr" className="flex w-full justify-between text-micro text-white">
          <span>{daily[0] && dates.key(daily[0].date)}</span>
          {last && <span>{dates.key(last.date)}</span>}
        </div>
      )}
      <DailyOverview daily={daily} currency={currency} />
    </section>
  );
}

function Flow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-[5px] text-caption-medium">
      {icon}
      {label}
      <span dir="ltr" className="tabular">
        {children}
      </span>
    </span>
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
