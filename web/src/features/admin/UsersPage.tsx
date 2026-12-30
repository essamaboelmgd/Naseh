import { ChevronLeft } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DayField } from '@/components/ui/DayField';
import { Input, Select } from '@/components/ui/Field';
import { SearchField } from '@/components/ui/SearchField';
import { GOVERNORATES } from '@/features/waitlist/governorates';
import type { AdminUserRow } from '@/lib/api/client';
import { isDateKey } from '@/lib/date-key';
import { formatPhone } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { USER_NOUN, countNoun } from '@/lib/plural';
import { StatusBadge } from './UserBadges';
import { useUsers, type UserFilters } from './hooks';
import { STATUS_LABELS, governorateLabel, sourceLabel } from './labels';
import { Pager } from './parts/Pager';
import { QueryView } from './parts/QueryView';
import { useAdminPlans } from './parts/queries';

const PAGE_SIZE = 20;
const FILTERS = ['plan', 'status', 'governorate', 'source', 'from', 'to'] as const;
type FilterKey = (typeof FILTERS)[number];

function filtersFrom(params: URLSearchParams): UserFilters {
  const read = (key: FilterKey) => params.get(key)?.trim() ?? '';
  const status = read('status');
  const governorate = read('governorate');
  const day = (key: 'from' | 'to') => (isDateKey(read(key)) ? { [key]: read(key) } : {});
  return {
    ...(read('plan') ? { plan: read('plan') } : {}),
    ...(status === 'ACTIVE' || status === 'SUSPENDED' ? { status } : {}),
    ...(Object.hasOwn(GOVERNORATES, governorate)
      ? { governorate: governorate as NonNullable<UserFilters['governorate']> }
      : {}),
    ...(read('source') ? { source: read('source') } : {}),
    ...day('from'),
    ...day('to'),
  };
}

export function UsersPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const term = useDeferredValue(search.trim());
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  const filters = filtersFrom(params);
  const used = FILTERS.filter((key) => params.get(key)).length;
  const [open, setOpen] = useState(used > 0);
  const users = useUsers({
    ...filters,
    page,
    pageSize: PAGE_SIZE,
    ...(term ? { search: term } : {}),
  });
  const change = (values: Record<string, string>) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('page');
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <PageHeader
        title={t('المستخدمين')}
        description={users.data ? countNoun(users.data.meta.total, USER_NOUN) : undefined}
      />
      <div className="mb-5 flex flex-col gap-4">
        <div className="flex gap-3">
          <SearchField
            label={t('بحث')}
            className="flex-1"
            placeholder={t('ابحث بالاسم أو الرقم أو الإيميل')}
            value={search}
            onChange={(value) => change({ search: value })}
          />
          <Button
            variant="secondary"
            className="h-[46px]"
            aria-expanded={open}
            aria-controls="user-filters"
            onClick={() => setOpen(!open)}
          >
            {used ? `${t('فلترة')} (${used})` : t('فلترة')}
          </Button>
        </div>
        {open && (
          <UserFiltersCard
            params={params}
            onChange={change}
            onClear={() => change(Object.fromEntries(FILTERS.map((key) => [key, ''])))}
            used={used}
          />
        )}
      </div>
      <QueryView query={users}>
        {(data) =>
          data.items.length === 0 ? (
            <Card className="p-10 text-center text-body text-ink-600">{t('مفيش نتايج.')}</Card>
          ) : (
            <>
              <Card className="overflow-hidden">
                <UsersTable users={data.items} />
                <ul className="divide-y divide-line-default lg:hidden">
                  {data.items.map((user) => (
                    <li key={user.id}>
                      <Link
                        to={`/admin/users/${user.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-4"
                      >
                        <UserIdentity user={user} />
                        <span className="flex flex-col items-end gap-1.5">
                          <PlanBadge code={user.planCode} />
                          {user.status === 'SUSPENDED' && <StatusBadge status={user.status} />}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
              <Pager
                page={page}
                pageSize={PAGE_SIZE}
                total={data.meta.total}
                onChange={(next) => change({ page: String(next) })}
              />
            </>
          )
        }
      </QueryView>
    </>
  );
}

function UserFiltersCard({
  params,
  onChange,
  onClear,
  used,
}: {
  params: URLSearchParams;
  onChange: (values: Record<string, string>) => void;
  onClear: () => void;
  used: number;
}) {
  const { t } = useTranslation();
  const plans = useAdminPlans();
  const select = (key: FilterKey) => ({
    value: params.get(key) ?? '',
    onChange: (event: { target: { value: string } }) => onChange({ [key]: event.target.value }),
  });
  return (
    <Card id="user-filters" className="flex flex-col gap-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          label={t('الباقة')}
          {...select('plan')}
          options={[
            { value: '', label: t('كل الباقات') },
            ...(plans.data?.plans.map((plan) => ({ value: plan.code, label: plan.name })) ?? []),
          ]}
        />
        <Select
          label={t('الحالة')}
          {...select('status')}
          options={[
            { value: '', label: t('كل الحالات') },
            { value: 'ACTIVE', label: t(STATUS_LABELS.ACTIVE) },
            { value: 'SUSPENDED', label: t(STATUS_LABELS.SUSPENDED) },
          ]}
        />
        <Select
          label={t('المحافظة')}
          {...select('governorate')}
          options={[
            { value: '', label: t('كل المحافظات') },
            ...Object.entries(GOVERNORATES).map(([value, label]) => ({ value, label: t(label) })),
          ]}
        />
        <Input
          label={t('المصدر (utm_source)')}
          dir="ltr"
          placeholder="facebook"
          {...select('source')}
        />
        <DayField
          label={t('سجّل من يوم')}
          value={params.get('from') ?? ''}
          onChange={(value) => onChange({ from: value })}
        />
        <DayField
          label={t('لحد يوم')}
          value={params.get('to') ?? ''}
          onChange={(value) => onChange({ to: value })}
        />
      </div>
      {used > 0 && (
        <Button variant="ghost" className="self-start" onClick={onClear}>
          {t('شيل الفلترة')}
        </Button>
      )}
    </Card>
  );
}

function UsersTable({ users }: { users: readonly AdminUserRow[] }) {
  const { t, dates } = useTranslation();
  return (
    <table className="hidden w-full text-body lg:table">
      <thead className="bg-bg-soft text-caption-medium text-ink-600">
        <tr>
          {['المستخدم', 'الباقة', 'المحافظة', 'المصدر', 'سجّل يوم', 'آخر ظهور'].map((label) => (
            <th key={label} scope="col" className="px-4 py-3 text-start font-medium first:ps-5">
              {t(label)}
            </th>
          ))}
          <th className="w-12" />
        </tr>
      </thead>
      <tbody className="divide-y divide-line-default">
        {users.map((user) => (
          <tr key={user.id} className="relative hover:bg-bg-soft">
            <td className="px-5 py-3.5">
              <UserIdentity user={user} />
            </td>
            <td className="px-4 py-3.5">
              <span className="flex flex-wrap gap-1.5">
                <PlanBadge code={user.planCode} />
                {user.status === 'SUSPENDED' && <StatusBadge status={user.status} />}
              </span>
            </td>
            <td className="px-4 py-3.5">{t(governorateLabel(user.governorate))}</td>
            <td className="px-4 py-3.5">
              <bdi>{t(sourceLabel(user.utmSource))}</bdi>
            </td>
            <td className="px-4 py-3.5 text-caption text-ink-600">{dates.date(user.createdAt)}</td>
            <td className="px-4 py-3.5 text-caption text-ink-600">
              {user.lastSeenAt ? dates.date(user.lastSeenAt) : '—'}
            </td>
            <td className="px-3">
              <Link
                to={`/admin/users/${user.id}`}
                aria-label={`${t('افتح')} ${user.name ?? user.phone ?? user.email ?? ''}`}
                className="grid size-9 place-items-center rounded-full text-ink-600 after:absolute after:inset-0"
              >
                <ChevronLeft className="size-4 ltr:rotate-180" aria-hidden />
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function UserIdentity({ user }: { user: AdminUserRow }) {
  const { t } = useTranslation();
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-body-strong text-brand-600"
      >
        {user.name?.charAt(0) ?? t('؟')}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 truncate text-body-strong">
          {user.name ?? t('بدون اسم')}
          {user.role === 'ADMIN' && <Badge tone="info">{t('أدمن')}</Badge>}
        </span>
        <bdi dir="ltr" className="truncate text-start text-caption text-ink-600">
          {user.phone ? formatPhone(user.phone) : user.email}
        </bdi>
      </span>
    </span>
  );
}

function PlanBadge({ code }: { code: string }) {
  const plans = useAdminPlans();
  const name = plans.data?.plans.find((plan) => plan.code === code)?.name ?? code;
  return <Badge tone={code === 'FREE' ? 'neutral' : 'brand'}>{name}</Badge>;
}
