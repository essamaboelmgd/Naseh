import { useTranslation } from '@/lib/i18n/useTranslation';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { StatGrid, StatPanel } from '@/components/ui/StatPanel';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import { USER_NOUN, countNoun } from '@/lib/plural';
import { useOverview } from './hooks';
import { SignupChart } from './SignupChart';

const PLAN_COLORS = {
  FREE: 'bg-ink-400',
  PREMIUM: 'bg-brand-500',
  FAMILY: 'bg-accent-500',
} as const;

export function OverviewPage() {
  const { t: translateCopy } = useTranslation();
  const overview = useOverview();
  if (overview.isPending) return <PageSpinner />;
  if (overview.isError) return <PageError message={messageFor(overview.error)} />;

  const { totals, plans, trialing, signupsByDay } = overview.data;
  const kpis = [
    { label: translateCopy('كل المستخدمين'), value: totals.users },
    { label: translateCopy('جداد آخر 7 أيام'), value: totals.newLast7Days },
    { label: translateCopy('نشطين آخر 7 أيام'), value: totals.activeLast7Days },
    { label: translateCopy('في فترة تجربة'), value: trialing },
  ];
  const planEntries = (Object.keys(plans) as (keyof typeof plans)[]).map((code) => ({
    code,
    count: plans[code],
  }));

  return (
    <>
      <PageHeader
        title={translateCopy('نظرة عامة')}
        description={translateCopy('الأرقام دي لحظية من قاعدة البيانات.')}
      />
      <div className="flex flex-col gap-6">
        <StatGrid>
          {kpis.map((kpi) => (
            <StatPanel key={kpi.label} label={kpi.label}>
              <p className="tabular text-number-l">{formatCount(kpi.value)}</p>
            </StatPanel>
          ))}
        </StatGrid>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card className="flex flex-col gap-6 p-6">
            <CardHeader
              title={translateCopy('التسجيلات')}
              description={translateCopy('آخر 30 يوم')}
            />
            <SignupChart data={signupsByDay} />
          </Card>

          <Card className="flex flex-col gap-6 p-6">
            <CardHeader
              title={translateCopy('الخطط')}
              description={say(
                `${countNoun(totals.onboarded, USER_NOUN)} ${totals.onboarded === 1 ? 'كمّل الإعداد' : 'كمّلوا الإعداد'} · ${countNoun(totals.suspended, USER_NOUN)} ${totals.suspended === 1 ? 'موقوف' : 'موقوفين'}`,
                `${countNoun(totals.onboarded, USER_NOUN)} completed setup · ${countNoun(totals.suspended, USER_NOUN)} suspended`,
              )}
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
                    {translateCopy(PLAN_NAMES[code])}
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
