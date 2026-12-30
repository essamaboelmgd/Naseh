import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { getAdminAnalytics, unwrap, type AnalyticsReport } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { CLIENT_LABELS, governorateLabel, sourceLabel } from './labels';
import { ORDER_STATUS, type OrderStatus } from './order-labels';
import { ColumnChart } from './parts/ColumnChart';
import { PeriodPicker } from './parts/PeriodPicker';
import { QueryView } from './parts/QueryView';
import { usePeriod } from './parts/use-period';
import { RankedBars } from './parts/RankedBars';
import { share } from './parts/figures';

type Kpi = AnalyticsReport['kpis']['newAccounts'];

const FUNNEL: readonly { key: keyof AnalyticsReport['funnel']; label: string }[] = [
  { key: 'created', label: 'عملوا حساب' },
  { key: 'finishedSetup', label: 'كمّلوا الإعداد' },
  { key: 'addedAccount', label: 'ضافوا حساب فلوس' },
  { key: 'recorded', label: 'سجّلوا أول عملية' },
  { key: 'recordedOn3Days', label: 'سجّلوا في 3 أيام مختلفة' },
  { key: 'paid', label: 'دفعوا اشتراك' },
];

export function AnalyticsPage() {
  const { t } = useTranslation();
  const period = usePeriod();
  const { from, to } = period;
  const report = useQuery({
    queryKey: ['admin', 'analytics', from, to],
    queryFn: () => unwrap(getAdminAnalytics({ query: { from, to } })),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader title={t('التحليلات')} description={t('مين بيسجّل، بيوصل لحد فين، وجاي منين.')} />
      <PeriodPicker {...period} />
      <QueryView query={report}>{(data) => <Figures report={data} />}</QueryView>
    </>
  );
}

function Figures({ report }: { report: AnalyticsReport }) {
  const { t, dates } = useTranslation();
  const { kpis } = report;
  const points = (values: (row: AnalyticsReport['daily'][number]) => number[]) =>
    report.daily.map((row) => ({
      key: row.date,
      label: dates.key(row.date),
      values: values(row),
    }));
  return (
    <div className="flex flex-col gap-6">
      <StatGrid>
        <KpiPanel label={t('حسابات جديدة')} kpi={kpis.newAccounts} />
        <KpiPanel label={t('ناس سجّلت عمليات')} kpi={kpis.recordedAccounts} />
        <KpiPanel label={t('ناس دفعت')} kpi={kpis.paidAccounts} />
        <KpiPanel label={t('نسبة اللي بدأ يستخدم')} kpi={kpis.activationRate} asShare />
      </StatGrid>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t('التسجيل والاستخدام')} />
          <ColumnChart
            title={t('التسجيل والاستخدام')}
            series={[
              { label: t('حسابات جديدة'), tone: 'ink' },
              { label: t('ناس سجّلت عمليات'), tone: 'brand' },
            ]}
            points={points((row) => [row.signups, row.recorders])}
            show={formatCount}
          />
        </Card>
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t('العمليات اللي اتسجّلت')} />
          <ColumnChart
            title={t('العمليات اللي اتسجّلت')}
            series={[{ label: t('عمليات'), tone: 'brand' }]}
            points={points((row) => [row.transactions])}
            show={formatCount}
          />
        </Card>
      </div>
      <Card className="flex flex-col gap-5 p-5">
        <CardHeader
          title={t('الحسابات الجديدة وصلت لحد فين')}
          description={t('من اللي عملوا حساب في الفترة دي، كام واحد كمّل كل خطوة لحد النهارده.')}
        />
        <Funnel funnel={report.funnel} />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-5 p-5">
          <CardHeader title={t('المحافظات')} />
          <RankedBars
            empty="مفيش حسابات جديدة في الفترة دي."
            show={formatCount}
            rows={report.governorates.map(({ governorate, users }) => ({
              key: governorate ?? '',
              label: t(governorateLabel(governorate)),
              value: users,
            }))}
          />
        </Card>
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-5">
            <CardHeader title={t('جايين منين')} />
            <RankedBars
              empty="مفيش حسابات جديدة في الفترة دي."
              show={formatCount}
              rows={report.sources.map(({ source, users }) => ({
                key: source ?? '',
                label: t(sourceLabel(source)),
                value: users,
              }))}
            />
          </Card>
          <Card className="flex flex-col gap-5 p-5">
            <CardHeader title={t('سجّلوا من')} />
            <RankedBars
              empty="مفيش حسابات جديدة في الفترة دي."
              show={formatCount}
              rows={report.clients.map(({ client, users }) => ({
                key: client ?? '',
                label: t(client ? (CLIENT_LABELS[client] ?? client) : 'مش معروف'),
                value: users,
              }))}
            />
          </Card>
          <Card className="flex flex-col gap-5 p-5">
            <CardHeader title={t('طلبات الاشتراك')} />
            <RankedBars
              empty="مفيش طلبات في الفترة دي."
              show={formatCount}
              rows={(Object.keys(ORDER_STATUS) as OrderStatus[]).map((status) => ({
                key: status,
                label: t(ORDER_STATUS[status].label),
                value: report.orders[status],
              }))}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}

function KpiPanel({ label, kpi, asShare = false }: { label: string; kpi: Kpi; asShare?: boolean }) {
  const { t } = useTranslation();
  const show = (value: number | null) =>
    asShare ? share(value) : value === null ? '—' : formatCount(value);
  return (
    <StatPanel label={label} note={`${t('الفترة اللي قبلها')}: ${show(kpi.previous)}`}>
      <p className="tabular text-number-l">{show(kpi.value)}</p>
    </StatPanel>
  );
}

function Funnel({ funnel }: { funnel: AnalyticsReport['funnel'] }) {
  const { t } = useTranslation();
  if (funnel.created === 0)
    return <p className="text-body text-ink-600">{t('مفيش حسابات جديدة في الفترة دي.')}</p>;
  return (
    <ol className="flex flex-col gap-3">
      {FUNNEL.map(({ key, label }) => {
        const reached = funnel[key] / funnel.created;
        return (
          <li
            key={key}
            className="grid items-center gap-x-4 gap-y-1.5 sm:grid-cols-[13rem_minmax(0,1fr)_8rem]"
          >
            <span className="text-body">{t(label)}</span>
            <span className="h-3 overflow-hidden rounded-pill bg-bg-soft" aria-hidden>
              <span
                className="block h-full rounded-pill bg-brand-500"
                style={{ width: `${reached * 100}%` }}
              />
            </span>
            <span className="tabular text-body-strong">
              {formatCount(funnel[key])}{' '}
              <span className="text-caption font-normal text-ink-600">{share(reached)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
