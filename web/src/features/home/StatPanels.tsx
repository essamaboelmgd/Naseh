import { useTranslation } from '@/lib/i18n/useTranslation';
import { ArrowDownLeft, ArrowUpRight, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { DailyFlowChart } from '@/features/finance/DailyFlowChart';
import { Money } from '@/features/finance/Money';
import type { Dashboard } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatCount } from '@/lib/format';
import { useBalancesHidden } from '@/features/settings/preferences';
import { say } from '@/lib/i18n/ui-text';

export function StatPanels({
  dashboard,
  showChart = true,
}: {
  dashboard: Dashboard;
  showChart?: boolean;
}) {
  const { t: tr, dates } = useTranslation();
  const hidden = useBalancesHidden();
  const { income, spending, net, currency, period, daily } = dashboard;
  const previous = dates.monthName(
    new Date(new Date(period.start).getTime() - 86_400_000).toISOString(),
  );
  const negative = net.total < 0;
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
      <Card
        className="col-span-2 flex min-w-0 flex-col items-start gap-2 p-[18px] md:col-span-1"
        data-testid="net-panel"
      >
        <p
          className={cn(
            'flex items-center gap-1.5 text-caption-medium',
            negative ? 'text-danger-600' : 'text-brand-600',
          )}
        >
          {negative ? (
            <TrendingDown aria-hidden className="size-4" />
          ) : (
            <TrendingUp aria-hidden className="size-4" />
          )}
          {tr('صافي الشهر ده')}
        </p>
        <Money value={net.total} signed currency={currency} size="l" privateBalance />
      </Card>
      <Panel
        label={tr('الدخل')}
        figures={income}
        currency={currency}
        previous={previous}
        rising="good"
      />
      <Panel
        label={tr('الصرف')}
        figures={spending}
        currency={currency}
        previous={previous}
        rising="bad"
      />
      {showChart && !hidden && daily.length > 0 && (
        <Card className="col-span-full flex min-w-0 flex-col gap-3 p-[18px]">
          <h2 className="text-h3">{tr('الدخل والصرف يوم بيوم')}</h2>
          <div className="flex gap-4 text-caption-medium">
            <Legend color="text-brand-600" icon={<ArrowDownLeft aria-hidden className="size-4" />}>
              {tr('الدخل')}
            </Legend>
            <Legend color="text-danger-600" icon={<ArrowUpRight aria-hidden className="size-4" />}>
              {tr('الصرف')}
            </Legend>
          </div>
          <DailyFlowChart daily={daily} currency={currency} />
        </Card>
      )}
    </div>
  );
}

function Legend({
  color,
  icon,
  children,
}: {
  color: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className={cn('flex items-center gap-1', color)}>
      {icon}
      {children}
    </span>
  );
}

function Panel({
  label,
  figures,
  currency,
  previous,
  rising,
}: {
  label: string;
  figures: Dashboard['income'];
  currency: string;
  previous: string;
  rising: 'good' | 'bad';
}) {
  const { t: tr } = useTranslation();
  const percent = figures.changePercent;
  const up = percent !== null && percent > 0;
  const Icon = up ? ArrowUpRight : ArrowDownLeft;
  const income = rising === 'good';
  const RoleIcon = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <Card className="flex min-w-0 flex-col items-start gap-2 p-[18px]">
      <p
        className={cn(
          'flex items-center gap-1 text-caption-medium',
          income ? 'text-brand-600' : 'text-danger-600',
        )}
      >
        <RoleIcon aria-hidden className="size-4" />
        {label}
      </p>
      <Money
        value={figures.total}
        currency={currency}
        size="l"
        className={cn('gap-1.5', income ? 'text-brand-600' : 'text-danger-600')}
      />
      {percent === 0 && <Badge>{say(`زي ${previous}`, `Same as ${previous}`)}</Badge>}
      {percent !== null && percent !== 0 && (
        <Badge tone={up === income ? 'brand' : 'warning'}>
          <Icon aria-hidden />
          {formatCount(Math.abs(percent))}% {up ? tr('أكتر') : tr('أقل')}
        </Badge>
      )}
    </Card>
  );
}
