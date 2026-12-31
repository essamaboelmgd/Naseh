import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { AreaChart } from '@/features/finance/AreaChart';
import type { Dashboard, SafeToSpend } from '@/lib/api/client';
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

const NOTES: Partial<Record<SafeToSpend['status'], string>> = {
  TODAY_USED: 'صرفت حصة النهارده بالكامل.',
  OVER: 'صرفك عدّى اللي في الخطة الشهر ده.',
  NO_INCOME: 'ضيف دخلك أو حدّد مرتبك المتوقع عشان نحسبلك.',
};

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
  const { t: tr, dates, currency: currencyName } = useTranslation();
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
      className="flex min-w-0 flex-col items-center gap-[18px] rounded-lg bg-hero px-5 pt-6 pb-8 text-white lg:items-start lg:gap-3.5 lg:p-7"
    >
      <div
        data-tour="summary"
        className="flex w-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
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

      <div data-tour="safe-to-spend" className="flex flex-col items-center gap-1.5 lg:items-start">
        <p className="text-body-strong text-white/85">{title}</p>
        <p className="tabular flex items-baseline gap-2.5 font-bold">
          <span dir="ltr" className="text-[48px] leading-[1.1] tracking-[-0.02em] lg:text-[64px]">
            {hidden ? '••••' : formatAmount(total)}
          </span>
          <span className="text-h2 text-white/85">{currencyName(currency)}</span>
        </p>
        {!hidden && overview && <Allowance safe={dashboard.safeToSpend} />}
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
          label={say('الصرف، الإجمالي المتراكم يوم بيوم', 'Spending, running total by day')}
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

/** Today's share and the plan it comes from, or why there is no share yet. */
function Allowance({ safe }: { safe: SafeToSpend }) {
  const { t: tr, currency } = useTranslation();
  const note = NOTES[safe.status];
  return (
    <p className="mb-1.5 text-center text-caption-medium lg:text-start">
      {note
        ? tr(note)
        : `${tr('من')} ${formatAmount(safe.dailyAllowance)} ${currency(safe.currency)}`}{' '}
      <Link to="/plan" className="underline underline-offset-4">
        {tr(safe.status === 'NO_INCOME' ? 'حدّد مرتبك' : 'شوف الخطة')}
      </Link>
    </p>
  );
}

function Change({ percent, previous }: { percent: number | null; previous: string }) {
  const { t: tr } = useTranslation();
  const Icon = percent !== null && percent > 0 ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-[5px] text-caption-medium">
      {percent === null ? (
        tr('أول شهر بنقارنه')
      ) : percent === 0 ? (
        say(`زي ${previous} بالظبط`, `Same as ${previous}`)
      ) : (
        <>
          <Icon className="size-3.5" aria-hidden />
          {formatCount(Math.abs(percent))}% {percent > 0 ? tr('أكتر') : tr('أقل')}{' '}
          {say('من', 'than')} {previous}
        </>
      )}
    </span>
  );
}
