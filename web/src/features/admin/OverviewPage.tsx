import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorNote } from '@/components/ui/Alert';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { useOverview } from './hooks';
import { SignupChart } from './SignupChart';

const PLAN_COLORS = {
  FREE: 'bg-ink-400',
  PREMIUM: 'bg-brand-500',
  FAMILY: 'bg-accent-500',
} as const;

export function OverviewPage() {
  const overview = useOverview();
  if (overview.isPending) return <PageSpinner />;
  if (overview.isError) return <ErrorNote message={messageFor(overview.error)} />;

  const { totals, plans, trialing, signupsByDay } = overview.data;
  const kpis = [
    { label: 'كل المستخدمين', value: totals.users },
    { label: 'جداد آخر 7 أيام', value: totals.newLast7Days },
    { label: 'نشطين آخر 7 أيام', value: totals.activeLast7Days },
    { label: 'في فترة تجربة', value: trialing },
  ];
  const planEntries = (Object.keys(plans) as (keyof typeof plans)[]).map((code) => ({
    code,
    count: plans[code],
  }));

  return (
    <>
      <PageHeader title="نظرة عامة" description="الأرقام دي لحظية من قاعدة البيانات." />
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((kpi) => (
            <Card key={kpi.label} className="flex flex-col gap-2 p-5">
              <dt className="text-caption text-ink-600">{kpi.label}</dt>
              <dd className="tabular text-number-l">{formatCount(kpi.value)}</dd>
            </Card>
          ))}
        </dl>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card className="flex flex-col gap-6 p-6">
            <CardHeader title="التسجيلات" description="آخر 30 يوم" />
            <SignupChart data={signupsByDay} />
          </Card>

          <Card className="flex flex-col gap-6 p-6">
            <CardHeader
              title="الخطط"
              description={`${formatCount(totals.onboarded)} كمّلوا الإعداد · ${formatCount(totals.suspended)} موقوفين`}
            />
            <div dir="ltr" className="flex h-3 overflow-hidden rounded-pill bg-bg-soft">
              {planEntries.map(({ code, count }) => (
                <div
                  key={code}
                  className={PLAN_COLORS[code]}
                  style={{ width: `${totals.users ? (count / totals.users) * 100 : 0}%` }}
                />
              ))}
            </div>
            <ul className="flex flex-col gap-3">
              {planEntries.map(({ code, count }) => (
                <li key={code} className="flex items-center justify-between text-body">
                  <span className="flex items-center gap-2">
                    <span className={`size-2.5 rounded-full ${PLAN_COLORS[code]}`} aria-hidden />
                    {PLAN_NAMES[code]}
                  </span>
                  <span className="tabular text-body-strong">{formatCount(count)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
