import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { AreaChart } from '@/features/finance/AreaChart';
import type { NetWorthRange } from '@/features/holdings/hooks';
import type { NetWorth } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useBalanceFormatter, useBalancesHidden } from '@/features/settings/preferences';
import { RANGES, changeSentence } from './net-worth-text';

const tabClass = (active: boolean) =>
  cn(
    'flex items-center rounded-pill px-4 whitespace-nowrap',
    active
      ? 'h-[37px] bg-bg-surface text-body-strong text-brand-600'
      : 'h-[34px] text-caption-medium text-white hover:bg-white/10',
  );

const SECTIONS = [
  { to: '/', label: 'نظرة عامة' },
  { to: '/recurring', label: 'المدفوعات' },
];

function RangeTabs({
  range,
  onRange,
}: {
  range: NetWorthRange;
  onRange: (r: NetWorthRange) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <div role="radiogroup" aria-label={tr('الفترة')} className="flex items-center gap-1">
      {RANGES.map((item) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={range === item.value}
          onClick={() => {
            onRange(item.value);
          }}
          className={tabClass(range === item.value)}
        >
          {tr(item.label)}
        </button>
      ))}
    </div>
  );
}

/** The green card: net worth, its change over the range and the growth line. */
export function NetWorthHero({
  data,
  range,
  onRange,
}: {
  data: NetWorth;
  range: NetWorthRange;
  onRange: (range: NetWorthRange) => void;
}) {
  const { t: tr, locale, currency } = useTranslation();
  const balance = useBalanceFormatter();
  const hidden = useBalancesHidden();
  const falling = (data.change?.amount ?? 0) < 0;
  const Icon = falling ? ArrowDownLeft : ArrowUpRight;
  return (
    <section
      data-tour="net-worth"
      aria-label={tr('صافي ثروتك')}
      className="bg-hero flex min-w-0 flex-col gap-4 text-white max-md:-mx-4 max-md:-mt-3 max-md:items-center max-md:px-4 max-md:pt-5 max-md:pb-11 md:max-lg:-mx-6 md:max-lg:-mt-5 md:max-lg:items-center md:max-lg:px-6 md:max-lg:pt-5 md:max-lg:pb-11 lg:rounded-lg lg:p-7"
    >
      <div className="flex max-w-full items-center gap-1 overflow-x-auto lg:hidden">
        <Link to="/" className={tabClass(false)}>
          {tr(SECTIONS[0]?.label ?? '')}
        </Link>
        <span aria-current="page" className={tabClass(true)}>
          {tr('صافي الثروة')}
        </span>
        <Link to="/recurring" className={tabClass(false)}>
          {tr(SECTIONS[1]?.label ?? '')}
        </Link>
      </div>
      <div className="flex w-full flex-col gap-5 max-lg:items-center lg:flex-row lg:items-end">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 max-lg:items-center lg:items-start">
          <p className="text-body-strong text-white/85">{tr('صافي ثروتك')}</p>
          <p className="tabular flex items-baseline gap-2.5 font-bold">
            <span dir="ltr" className="text-[48px] leading-[1.1] tracking-[-0.02em]">
              {balance(data.netWorth)}
            </span>
            <span className="text-h2 text-white/85">{currency(data.currency)}</span>
          </p>
          {!hidden && (
            <span className="flex items-center gap-1 rounded-pill bg-white/20 px-2.5 py-[5px] text-caption-medium">
              {data.change && <Icon className="size-3.5" aria-hidden />}
              {changeSentence(data.change, range, locale)}
            </span>
          )}
        </div>
        <RangeTabs range={range} onRange={onRange} />
      </div>
      {!hidden && (
        <AreaChart
          variant="onBrand"
          fitValues
          className="-mx-[1.35%] h-[96px] w-[102.7%] max-w-none lg:h-[160px]"
          values={data.series.map((point) => point.netWorth)}
          label={tr('تطور صافي الثروة')}
        />
      )}
    </section>
  );
}
