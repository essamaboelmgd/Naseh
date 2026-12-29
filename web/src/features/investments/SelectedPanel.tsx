import { useTranslation } from '@/lib/i18n/useTranslation';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Toggle } from '@/components/ui/Toggle';
import { alertSentence } from '@/features/alerts/alert-text';
import { AreaChart } from '@/features/finance/AreaChart';
import { ChangeBadge } from '@/features/holdings/ChangeBadge';
import { holdingTitle } from '@/features/holdings/holding-labels';
import { usePriceHistory } from '@/features/holdings/hooks';
import type { Holding, PriceAlert } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatAmount, formatUnitPrice } from '@/lib/format';
import { priceHistory } from './price-history';

const RANGES = [
  { days: 7, label: 'أسبوع' },
  { days: 30, label: 'شهر' },
  { days: 90, label: '3 شهور' },
  { days: 365, label: 'سنة' },
] as const;
/** The selected holding's quote, recorded prices and alert control. */
export function SelectedPanel({
  holding,
  alert,
  onToggleAlert,
  onNewAlert,
}: {
  holding: Holding;
  alert: PriceAlert | undefined;
  onToggleAlert: (enabled: boolean) => void;
  onNewAlert: () => void;
}) {
  const { t: tr } = useTranslation();
  const [days, setDays] = useState<number>(30);
  const marketKind = holding.kind === 'CRYPTO' ? 'CRYPTO' : 'STOCK';
  const symbol = holding.kind === 'STOCK' || holding.kind === 'CRYPTO' ? holding.symbol : null;
  const history = usePriceHistory(marketKind, symbol, days);
  const { points, positions } = priceHistory(history.data);
  const canAlert = holding.kind === 'STOCK' || holding.kind === 'CRYPTO';
  return (
    <Card className="flex min-w-0 flex-col items-start gap-3.5 p-5">
      <div className="flex w-full items-center justify-between gap-3">
        <Link to={`/holdings/${holding.id}`} className="text-h3 hover:underline">
          {holdingTitle(holding)}
          {holding.symbol && holding.name ? ` · ${holding.symbol}` : ''}
        </Link>
        <ChangeBadge bp={holding.dayChangeBp} icon />
      </div>
      <p className="tabular flex items-baseline gap-1.5">
        <span dir="ltr" className="text-number-l tracking-[-0.01em]">
          {holding.unitPrice === null
            ? formatAmount(holding.value)
            : formatUnitPrice(holding.unitPrice)}
        </span>
        <span className="text-caption-medium text-ink-600">{tr('ج.م')}</span>
      </p>
      {points.length ? (
        <AreaChart
          values={points.map((point) => point.price)}
          positions={positions}
          fitValues
          grid
          label={tr('الأسعار المسجلة في الفترة')}
          className="h-[150px]"
        />
      ) : (
        <div className="grid h-[150px] w-full place-items-center rounded-field bg-bg-soft text-caption text-ink-600">
          {history.isFetching
            ? tr('بنحمّل الأسعار…')
            : history.isError
              ? tr('تعذر تحميل الأسعار')
              : tr('مفيش أسعار مسجلة في الفترة دي')}
        </div>
      )}
      <p className="text-caption text-ink-600">
        {history.data?.truncated ? tr('آخر 1000 سعر مسجل') : tr('الأسعار المسجلة في الفترة')}
      </p>
      <div
        role="radiogroup"
        aria-label={tr('فترة أسعار العمليات')}
        className="flex max-w-full items-center"
      >
        {RANGES.map((range) => (
          <button
            key={range.days}
            type="button"
            role="radio"
            aria-checked={days === range.days}
            onClick={() => {
              setDays(range.days);
            }}
            className={cn(
              'rounded-pill px-4 py-2 whitespace-nowrap',
              days === range.days
                ? 'bg-ink-900 text-body-strong text-white'
                : 'text-caption-medium text-ink-600 hover:bg-bg-soft',
            )}
          >
            {tr(range.label)}
          </button>
        ))}
      </div>
      {canAlert &&
        (alert ? (
          <div className="flex w-full items-center gap-2.5 rounded-field bg-bg-soft px-3.5 py-3">
            <Bell className="size-[18px]" aria-hidden />
            <span className="flex-1 text-body">{alertSentence(alert)}</span>
            <Toggle
              label={alertSentence(alert)}
              checked={alert.status === 'ACTIVE'}
              onChange={onToggleAlert}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onNewAlert}
            className="flex w-full items-center gap-2.5 rounded-field bg-bg-soft px-3.5 py-3 text-start text-body hover:bg-line-default"
          >
            <Bell className="size-[18px]" aria-hidden />
            <span className="flex-1">{tr('ضيف تنبيه للسعر')}</span>
          </button>
        ))}
    </Card>
  );
}
