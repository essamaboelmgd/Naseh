import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Megaphone } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { getAdminMarketing, unwrap, type MarketingReport } from '@/lib/api/client';
import { formatCount, formatPiastres } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { LedgerSection } from './LedgerSection';
import { sourceLabel } from './labels';
import { FilterTabs } from './parts/FilterTabs';
import { ratio, share } from './parts/figures';
import { PeriodPicker } from './parts/PeriodPicker';
import { QueryView } from './parts/QueryView';
import { usePeriod } from './parts/use-period';

type Totals = MarketingReport['totals'];
type Row = MarketingReport['rows'][number];

const amount = (value: number | null) => (value === null ? '—' : formatPiastres(Math.round(value)));

const COLUMNS: readonly { label: string; show: (row: Totals) => string }[] = [
  { label: 'زيارات', show: (row) => formatCount(row.visits) },
  { label: 'قايمة الانتظار', show: (row) => formatCount(row.joins) },
  { label: 'حسابات', show: (row) => formatCount(row.accounts) },
  { label: 'دفعوا', show: (row) => formatCount(row.payers) },
  { label: 'دخل', show: (row) => amount(row.revenue) },
  { label: 'اتصرف', show: (row) => amount(row.spend) },
  { label: 'تكلفة المشترك', show: (row) => amount(row.cac) },
  { label: 'العائد', show: (row) => ratio(row.roas) },
];

export function MarketingPage() {
  const { t } = useTranslation();
  const period = usePeriod();
  const [params, setParams] = useSearchParams();
  const groupBy = params.get('by') === 'campaign' ? 'campaign' : 'source';
  const { from, to } = period;
  const report = useQuery({
    queryKey: ['admin', 'marketing', from, to, groupBy],
    queryFn: () => unwrap(getAdminMarketing({ query: { from, to, groupBy } })),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader
        title={t('الإعلانات والتسويق')}
        description={t('الناس جاية منين، وكل جنيه إعلان رجّع كام. الفلوس اللي رجّعتها مش محسوبة.')}
      />
      <PeriodPicker {...period} />
      <div className="flex flex-col gap-6">
        <QueryView query={report}>
          {(data) => (
            <>
              <MarketingTotals totals={data.totals} />
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <CardHeader title={t('كل مصدر عمل إيه')} />
                  <FilterTabs
                    label={t('التقسيم')}
                    value={groupBy}
                    onChange={(value) =>
                      setParams(
                        (previous) => {
                          const next = new URLSearchParams(previous);
                          next.set('by', value);
                          return next;
                        },
                        { replace: true },
                      )
                    }
                    tabs={[
                      { value: 'source' as const, label: t('بالمصدر') },
                      { value: 'campaign' as const, label: t('بالحملة') },
                    ]}
                  />
                </div>
                {data.rows.length === 0 ? (
                  <EmptyState
                    icon={<Megaphone aria-hidden />}
                    title={t('مفيش زيارات في الفترة دي')}
                    body={t('حط utm_source في روابط الإعلانات عشان كل مصدر يظهر لوحده.')}
                  />
                ) : (
                  <SourceTable rows={data.rows} byCampaign={groupBy === 'campaign'} />
                )}
              </Card>
            </>
          )}
        </QueryView>
        <LedgerSection
          key={`${from}:${to}`}
          only="AD_SPEND"
          title={t('صرف الإعلانات')}
          description={t('اكتب المصدر زي اللي في الرابط بالظبط عشان يتربط بالتسجيلات.')}
          period={{ from, to }}
        />
      </div>
    </>
  );
}

function MarketingTotals({ totals }: { totals: Totals }) {
  const { t } = useTranslation();
  return (
    <>
      <StatGrid>
        <StatPanel
          label={t('حسابات جديدة')}
          note={`${share(totals.conversion)} ${t('من الزيارات')}`}
        >
          <p className="tabular text-number-l">{formatCount(totals.accounts)}</p>
        </StatPanel>
        <StatPanel label={t('اتصرف على الإعلانات')}>
          <p className="tabular text-number-l">{amount(totals.spend)}</p>
        </StatPanel>
        <StatPanel
          label={t('تكلفة المشترك')}
          note={`${formatCount(totals.newPayers)} ${t('دفعوا لأول مرة')}`}
        >
          <p className="tabular text-number-l">{amount(totals.cac)}</p>
        </StatPanel>
        <StatPanel label={t('العائد')} note={t('كل جنيه إعلان دخّل كام')}>
          <p className="tabular text-number-l">{ratio(totals.roas)}</p>
        </StatPanel>
      </StatGrid>
      {totals.impressions > 0 && (
        <Card className="grid grid-cols-2 gap-x-6 gap-y-4 p-5 sm:grid-cols-3 lg:grid-cols-5">
          {(
            [
              ['مرات الظهور', formatCount(totals.impressions)],
              ['الضغطات', formatCount(totals.clicks)],
              ['نسبة الضغط', share(totals.ctr)],
              ['تكلفة الضغطة', amount(totals.cpc)],
              ['تكلفة ألف ظهور', amount(totals.cpm)],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <p className="text-caption text-ink-600">{t(label)}</p>
              <p className="tabular text-body-strong">{value}</p>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

function SourceTable({ rows, byCampaign }: { rows: readonly Row[]; byCampaign: boolean }) {
  const { t } = useTranslation();
  const name = (row: Row) => t(sourceLabel(row.source));
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-body">
          <thead className="bg-bg-soft text-caption-medium text-ink-600">
            <tr>
              <th scope="col" className="px-5 py-3 text-start font-medium">
                {t(byCampaign ? 'الحملة' : 'المصدر')}
              </th>
              {COLUMNS.map((column) => (
                <th key={column.label} scope="col" className="px-3 py-3 text-start font-medium">
                  {t(column.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-default">
            {rows.map((row) => (
              <tr key={`${row.source}:${row.campaign}`}>
                <th scope="row" className="px-5 py-3 text-start">
                  <SourceName row={row} name={name(row)} byCampaign={byCampaign} />
                </th>
                {COLUMNS.map((column) => (
                  <td key={column.label} className="tabular px-3 py-3 whitespace-nowrap">
                    {column.show(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line-default border-t border-line-default lg:hidden">
        {rows.map((row) => (
          <li key={`${row.source}:${row.campaign}`} className="flex flex-col gap-3 px-5 py-4">
            <SourceName row={row} name={name(row)} byCampaign={byCampaign} />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-caption sm:grid-cols-4">
              {COLUMNS.map((column) => (
                <div key={column.label}>
                  <dt className="text-ink-600">{t(column.label)}</dt>
                  <dd className="tabular text-body-strong">{column.show(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

function SourceName({ row, name, byCampaign }: { row: Row; name: string; byCampaign: boolean }) {
  const { t } = useTranslation();
  if (!byCampaign) return <bdi className="text-body-strong">{name}</bdi>;
  return (
    <span className="flex flex-col">
      <bdi className="text-body-strong">{row.campaign ?? t('من غير حملة')}</bdi>
      <bdi className="text-caption font-normal text-ink-600">{name}</bdi>
    </span>
  );
}
