import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CircleCheck, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardHeader } from '@/components/ui/Card';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { Money } from '@/features/finance/Money';
import { getAdminFinance, getAdminOrders, unwrap, type AdminOverview } from '@/lib/api/client';
import { cairoDateKey } from '@/lib/date-key';
import { formatCount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ORDER_NOUN, USER_NOUN, countNoun } from '@/lib/plural';
import { useOverview } from './hooks';
import { ColumnChart } from './parts/ColumnChart';
import { DetailList } from './parts/DetailList';
import { QueryView } from './parts/QueryView';
import { RankedBars } from './parts/RankedBars';
import { presetPeriod } from './parts/period';

export function OverviewPage() {
  const { t } = useTranslation();
  const overview = useOverview();
  return (
    <>
      <PageHeader title={t('نظرة عامة')} />
      <div className="flex flex-col gap-6">
        <PendingOrders />
        <QueryView query={overview}>{(data) => <Figures overview={data} />}</QueryView>
      </div>
    </>
  );
}

/** The one thing on this page that waits for a person: money sent and not yet checked. */
function PendingOrders() {
  const { t } = useTranslation();
  const orders = useQuery({
    queryKey: ['admin', 'orders', 'pending-count'],
    queryFn: () => unwrap(getAdminOrders({ query: { status: 'PENDING', pageSize: 1 } })),
  });
  if (!orders.data) return null;
  const waiting = orders.data.counts.PENDING ?? 0;
  if (waiting === 0)
    return (
      <p className="flex items-center gap-2 text-body text-ink-600">
        <CircleCheck className="size-5 text-brand-600" aria-hidden />
        {t('مفيش طلبات اشتراك مستنياك.')}
      </p>
    );
  return (
    <Link
      to="/admin/orders"
      className="flex min-h-16 items-center gap-4 rounded-md bg-warning-50 px-5 py-4 text-warning-700 hover:brightness-95"
    >
      <ReceiptText className="size-6 shrink-0" aria-hidden />
      <span className="flex-1 text-h3">
        {say(
          `${countNoun(waiting, ORDER_NOUN)} مستني تراجعه`,
          `${countNoun(waiting, ORDER_NOUN)} waiting for you`,
        )}
      </span>
      <ArrowLeft className="size-5 shrink-0 ltr:rotate-180" aria-hidden />
    </Link>
  );
}

function Figures({ overview }: { overview: AdminOverview }) {
  const { t, dates } = useTranslation();
  const { totals, plans, trialing, signupsByDay } = overview;
  return (
    <>
      <StatGrid>
        <StatPanel
          label={t('كل المستخدمين')}
          note={`${formatCount(totals.newLast7Days)} ${t('جداد آخر 7 أيام')}`}
        >
          <p className="tabular text-number-l">{formatCount(totals.users)}</p>
        </StatPanel>
        <StatPanel label={t('نشطين آخر 7 أيام')}>
          <p className="tabular text-number-l">{formatCount(totals.activeLast7Days)}</p>
        </StatPanel>
        <StatPanel label={t('في فترة تجربة')}>
          <p className="tabular text-number-l">{formatCount(trialing)}</p>
        </StatPanel>
        <StatPanel
          label={t('العمليات المسجّلة')}
          note={`${formatCount(totals.transactionsLast7Days)} ${t('آخر 7 أيام')}`}
        >
          <p className="tabular text-number-l">{formatCount(totals.transactions)}</p>
        </StatPanel>
      </StatGrid>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-5">
            <CardHeader
              title={t('التسجيلات')}
              description={t('آخر 30 يوم')}
              action={<MoreLink to="/admin/analytics" />}
            />
            <ColumnChart
              title={t('التسجيلات')}
              series={[{ label: t('حسابات جديدة'), tone: 'brand' }]}
              points={signupsByDay.map(({ date, count }) => ({
                key: date,
                label: dates.key(date.slice(0, 10)),
                values: [count],
              }))}
              show={formatCount}
            />
          </Card>
          <MoneyCard />
        </div>
        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-5 p-5">
            <CardHeader title={t('المستخدمين على كل باقة')} />
            <RankedBars
              empty="مفيش مستخدمين لسه."
              show={formatCount}
              rows={plans.map(({ code, name, count }) => ({
                key: code,
                label: name,
                value: count,
              }))}
            />
          </Card>
          <Card className="flex flex-col gap-3 p-5">
            <CardHeader title={t('الناس بتستخدم إيه')} />
            <DetailList
              rows={[
                ['كمّلوا الإعداد', countNoun(totals.onboarded, USER_NOUN)],
                ['الميزانيات', formatCount(totals.budgets)],
                ['الالتزامات والاشتراكات', formatCount(totals.recurring)],
                ['الديون والسلف', formatCount(totals.debts)],
                ['القسمة', formatCount(totals.splits)],
                ['حسابات موقوفة', formatCount(totals.suspended)],
              ]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}

function MoneyCard() {
  const { t } = useTranslation();
  const [period] = useState(() => presetPeriod('30', cairoDateKey(new Date().toISOString())));
  const finance = useQuery({
    queryKey: ['admin', 'finance', period.from, period.to],
    queryFn: () => unwrap(getAdminFinance({ query: period })),
  });
  return (
    <Card className="flex flex-col gap-5 p-5">
      <CardHeader
        title={t('الفلوس')}
        description={t('آخر 30 يوم')}
        action={<MoreLink to="/admin/finance" />}
      />
      <QueryView query={finance}>
        {(data) => (
          <dl className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ['دخل', data.revenue, false],
                ['خرج', data.expenses + data.adSpend + data.refunds, false],
                ['صافي الفترة', data.net, true],
              ] as const
            ).map(([label, value, signed]) => (
              <div key={label}>
                <dt className="text-caption text-ink-600">{t(label)}</dt>
                <dd>
                  <Money size="m" value={value} signed={signed} />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </QueryView>
    </Card>
  );
}

function MoreLink({ to }: { to: string }) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 shrink-0 items-center text-caption-medium text-brand-600 hover:underline"
    >
      {t('التفاصيل')}
    </Link>
  );
}
