import { ArrowRight } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorNote, PageError } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMe } from '@/features/auth/session-hooks';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { messageFor, type AdminUserDetail } from '@/lib/api/client';
import { formatDate, formatPhone } from '@/lib/format';
import { useAdminUser, useGrantPlan, useUpdateUser } from './hooks';
import { ACTION_LABELS } from './labels';
import { PlanBadge, StatusBadge } from './UsersPage';

export function UserDetailPage() {
  const { id = '' } = useParams();
  const detail = useAdminUser(id);
  const me = useMe();

  if (detail.isPending) return <PageSpinner />;
  if (detail.isError) return <PageError message={messageFor(detail.error)} />;

  const { user, subscription, history, activeSessions, audit } = detail.data;
  const isSelf = me.data?.user.id === user.id;

  return (
    <>
      <Link
        to="/admin/users"
        className="mb-4 inline-flex items-center gap-1 text-caption-medium text-ink-600 hover:text-ink-900"
      >
        <ArrowRight className="size-4" aria-hidden />
        المستخدمين
      </Link>
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-brand-500 text-h2 text-white">
          {user.name?.charAt(0) ?? '؟'}
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="flex flex-wrap items-center gap-2 text-h1">
            {user.name ?? 'بدون اسم'}
            {user.role === 'ADMIN' && <Badge tone="info">أدمن</Badge>}
          </h1>
          <p dir="ltr" className="text-end text-body text-ink-600">
            {user.phone ? formatPhone(user.phone) : user.email}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="flex flex-col gap-4 p-6">
          <CardHeader title="الحساب" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-body">
            <dt className="text-ink-600">الحالة</dt>
            <dd>
              <StatusBadge status={user.status} />
            </dd>
            <dt className="text-ink-600">الخطة</dt>
            <dd>
              <PlanBadge code={subscription.planCode} />
            </dd>
            {subscription.currentPeriodEnd && (
              <>
                <dt className="text-ink-600">تنتهي في</dt>
                <dd>{formatDate(subscription.currentPeriodEnd)}</dd>
              </>
            )}
            <dt className="text-ink-600">سجّل في</dt>
            <dd>{formatDate(user.createdAt)}</dd>
            <dt className="text-ink-600">آخر ظهور</dt>
            <dd>{user.lastSeenAt ? formatDate(user.lastSeenAt) : '—'}</dd>
            <dt className="text-ink-600">أجهزة مفتوحة</dt>
            <dd className="tabular">{activeSessions}</dd>
            <dt className="text-ink-600">كمّل الإعداد</dt>
            <dd>{user.onboarded ? 'أيوه' : 'لأ'}</dd>
          </dl>
          {!isSelf && <AccountActions detail={detail.data} />}
        </Card>

        <GrantPlanForm userId={user.id} />

        <Card className="flex flex-col gap-4 p-6">
          <CardHeader title="سجل الاشتراكات" />
          {history.length === 0 ? (
            <p className="text-body text-ink-600">على الخطة المجانية من الأول.</p>
          ) : (
            <ul className="divide-y divide-line-default">
              {history.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-body">
                  <span>
                    {PLAN_NAMES[row.planCode]} ·{' '}
                    <span className="text-ink-600">
                      {row.source === 'TRIAL'
                        ? 'تجربة'
                        : row.source === 'ADMIN'
                          ? 'من الأدمن'
                          : 'دفع'}
                    </span>
                  </span>
                  <span className="text-caption text-ink-600">
                    {formatDate(row.createdAt)} ← {formatDate(row.currentPeriodEnd)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-4 p-6">
          <CardHeader title="اللي اتعمل على الحساب" />
          {audit.length === 0 ? (
            <p className="text-body text-ink-600">مفيش حاجة لسه.</p>
          ) : (
            <ul className="divide-y divide-line-default">
              {audit.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-3 text-body"
                >
                  <span>
                    {ACTION_LABELS[entry.action] ?? entry.action} ·{' '}
                    <span className="text-ink-600">{entry.actor?.name ?? 'أدمن'}</span>
                  </span>
                  <span className="text-caption text-ink-600">{formatDate(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function AccountActions({ detail }: { detail: AdminUserDetail }) {
  const update = useUpdateUser(detail.user.id);
  const suspended = detail.user.status === 'SUSPENDED';
  const admin = detail.user.role === 'ADMIN';

  return (
    <div className="flex flex-col gap-3 border-t border-line-default pt-4">
      <ErrorNote message={update.error ? messageFor(update.error) : null} />
      <div className="flex flex-wrap gap-3">
        <Button
          variant={suspended ? 'brand' : 'danger'}
          size="sm"
          loading={update.isPending && update.variables.status !== undefined}
          onClick={() => {
            update.mutate({ status: suspended ? 'ACTIVE' : 'SUSPENDED' });
          }}
        >
          {suspended ? 'رجّع الحساب' : 'أوقف الحساب'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={update.isPending && update.variables.role !== undefined}
          onClick={() => {
            update.mutate({ role: admin ? 'USER' : 'ADMIN' });
          }}
        >
          {admin ? 'شيل صلاحية الأدمن' : 'خليه أدمن'}
        </Button>
      </div>
    </div>
  );
}

const PLAN_OPTIONS = [
  { value: 'PREMIUM', label: PLAN_NAMES.PREMIUM },
  { value: 'FAMILY', label: PLAN_NAMES.FAMILY },
  { value: 'FREE', label: `${PLAN_NAMES.FREE} (إنهاء الخطة الحالية)` },
] as const;

function GrantPlanForm({ userId }: { userId: string }) {
  const [planCode, setPlanCode] = useState<'FREE' | 'PREMIUM' | 'FAMILY'>('PREMIUM');
  const [days, setDays] = useState('30');
  const grant = useGrantPlan(userId);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    grant.mutate({
      planCode,
      days: Number(days),
      interval: Number(days) >= 365 ? 'YEAR' : 'MONTH',
    });
  };

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <CardHeader
          title="فعّل خطة"
          description="لحد ما الدفع أونلاين يشتغل، التفعيل بيتم من هنا ويتسجل في السجل."
        />
        <Select
          label="الخطة"
          value={planCode}
          onChange={(event) => {
            setPlanCode(event.target.value as typeof planCode);
          }}
          options={PLAN_OPTIONS}
        />
        {planCode !== 'FREE' && (
          <Input
            label="المدة بالأيام"
            type="number"
            min={1}
            max={3660}
            value={days}
            onChange={(event) => {
              setDays(event.target.value);
            }}
            required
          />
        )}
        <ErrorNote message={grant.error ? messageFor(grant.error) : null} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={grant.isPending}>
            {planCode === 'FREE' ? 'أنهِ الخطة' : 'فعّل'}
          </Button>
          {grant.isSuccess && (
            <span role="status" className="text-caption-medium text-brand-600">
              اتفعّلت
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
