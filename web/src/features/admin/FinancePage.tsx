import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import { getAdminFinance, unwrap, type FinanceReport } from '@/lib/api/client';
import { fromDateKey } from '@/lib/date-key';
import { formatPiastres } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { LedgerSection } from './LedgerSection';
import { ColumnChart } from './parts/ColumnChart';
import { DetailList } from './parts/DetailList';
import { PeriodPicker } from './parts/PeriodPicker';
import { QueryView } from './parts/QueryView';
import { usePeriod } from './parts/use-period';
import { RankedBars } from './parts/RankedBars';
import { useAdminPlans } from './parts/queries';

export function FinancePage() {
  const { t } = useTranslation();
  const period = usePeriod();
  const { from, to } = period;
  const report = useQuery({
    queryKey: ['admin', 'finance', from, to],
    queryFn: () => unwrap(getAdminFinance({ query: { from, to } })),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title={t('المالية')}
        description={t('اللي دخل من الاشتراكات، واللي اتصرف، واللي فضل.')}
      />
      <PeriodPicker {...period} />
      <div className="flex flex-col gap-6">
        <QueryView query={report}>{(data) => <FinanceFigures report={data} />}</QueryView>
        <LedgerSection
          key={`${from}:${to}`}
          title={t('المصاريف والتوزيع')}
          description={t('الاشتراكات بتتحسب لوحدها. هنا بتسجّل اللي خرج.')}
          period={{ from, to }}
        />
      </div>
    </>
  );
}

function FinanceFigures({ report }: { report: FinanceReport }) {
  const { t, dates } = useTranslation();
  const plans = useAdminPlans();
  const monthly = report.seriesUnit === 'month';
  const label = (key: string) =>
    monthly ? dates.monthYear(fromDateKey(`${key.slice(0, 7)}-01`).toISOString()) : dates.key(key);
  return (
    <>
      <StatGrid>
        <StatPanel label={t('دخل')} note={t('اشتراكات اتأكد دفعها')}>
          <Money size="l" value={report.revenue} />
        </StatPanel>
        <StatPanel label={t('خرج')} note={t('مصاريف وإعلانات وفلوس رجعت')}>
          <Money size="l" value={report.expenses + report.adSpend + report.refunds} />
        </StatPanel>
        <StatPanel label={t('صافي الفترة')} note={t('قبل توزيع الأرباح')}>
          <Money size="l" value={report.net} signed />
        </StatPanel>
        <StatPanel label={t('المتاح دلوقتي')} note={t('من أول يوم، بعد كل التوزيعات')}>
          <Money size="l" value={report.available} signed />
        </StatPanel>
      </StatGrid>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t(monthly ? 'شهر بشهر' : 'يوم بيوم')} />
          <ColumnChart
            title={t('الدخل والخرج')}
            series={[
              { label: t('دخل'), tone: 'brand' },
              { label: t('خرج'), tone: 'ink' },
            ]}
            points={report.series.map((row) => ({
              key: row.date,
              label: label(row.date),
              values: [row.revenue, row.expenses + row.adSpend + row.refunds],
            }))}
            show={formatPiastres}
          />
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <CardHeader title={t('الحساب جه إزاي')} />
          <DetailList
            rows={[
              ['الاشتراكات', <Money key="revenue" value={report.revenue} />],
              ['فلوس رجعت', <Money key="refunds" value={0 - report.refunds} />],
              ['المصاريف', <Money key="expenses" value={0 - report.expenses} />],
              ['الإعلانات', <Money key="ads" value={0 - report.adSpend} />],
              ['صافي الفترة', <Money key="net" value={report.net} signed />],
              ['اتوزّع أرباح', <Money key="distributed" value={0 - report.distributed} />],
            ]}
          />
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t('الدخل حسب الباقة')} />
          <RankedBars
            empty="مفيش اشتراكات مدفوعة في الفترة دي."
            show={(value) => <Money value={value} />}
            rows={report.revenueByPlan.map(({ planCode, amount }) => ({
              key: planCode,
              label: plans.data?.plans.find((plan) => plan.code === planCode)?.name ?? planCode,
              value: amount,
            }))}
          />
        </Card>
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t('الدخل حسب طريقة الدفع')} />
          <RankedBars
            empty="مفيش اشتراكات مدفوعة في الفترة دي."
            show={(value) => <Money value={value} />}
            rows={report.revenueByMethod.map(({ method, amount }) => ({
              key: method ?? '',
              label: method ?? t('من غير طريقة دفع'),
              value: amount,
            }))}
          />
        </Card>
      </div>
    </>
  );
}
