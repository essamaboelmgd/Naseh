import { ChevronLeft, Search } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/layout/AppShell';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSpinner } from '@/components/ui/Spinner';
import { PLAN_NAMES } from '@/features/subscription/plan-copy';
import { messageFor, type AdminUserRow } from '@/lib/api/client';
import { formatCount, formatDate, formatPhone } from '@/lib/format';
import { useUsers, type UserFilters } from './hooks';
import { STATUS_LABELS } from './labels';

const PAGE_SIZE = 20;
const filterClass =
  'h-11 rounded-sm border border-line-default bg-bg-surface px-3 text-body focus:border-ink-900 focus:outline-none';

export function UsersPage() {
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState<UserFilters['plan']>();
  const [status, setStatus] = useState<UserFilters['status']>();
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(search.trim());

  const users = useUsers({
    page,
    pageSize: PAGE_SIZE,
    ...(deferredSearch ? { search: deferredSearch } : {}),
    ...(plan ? { plan } : {}),
    ...(status ? { status } : {}),
  });
  const pages = users.data ? Math.max(1, Math.ceil(users.data.meta.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader
        title="المستخدمين"
        description={users.data ? `${formatCount(users.data.meta.total)} مستخدم` : undefined}
      />
      <div className="mb-5 flex flex-col gap-3 md:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">بحث</span>
          <Search
            className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-ink-400"
            aria-hidden
          />
          <input
            type="search"
            placeholder="ابحث بالاسم أو الرقم أو الإيميل"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className={`${filterClass} w-full ps-9`}
          />
        </label>
        <div className="grid grid-cols-2 gap-3 md:flex">
          <select
            aria-label="الخطة"
            className={filterClass}
            value={plan ?? ''}
            onChange={(event) => {
              setPlan((event.target.value || undefined) as UserFilters['plan']);
              setPage(1);
            }}
          >
            <option value="">كل الخطط</option>
            {(['FREE', 'PREMIUM', 'FAMILY'] as const).map((code) => (
              <option key={code} value={code}>
                {PLAN_NAMES[code]}
              </option>
            ))}
          </select>
          <select
            aria-label="الحالة"
            className={filterClass}
            value={status ?? ''}
            onChange={(event) => {
              setStatus((event.target.value || undefined) as UserFilters['status']);
              setPage(1);
            }}
          >
            <option value="">كل الحالات</option>
            <option value="ACTIVE">{STATUS_LABELS.ACTIVE}</option>
            <option value="SUSPENDED">{STATUS_LABELS.SUSPENDED}</option>
          </select>
        </div>
      </div>

      {users.isPending ? (
        <PageSpinner />
      ) : users.isError ? (
        <ErrorNote message={messageFor(users.error)} />
      ) : users.data.items.length === 0 ? (
        <Card className="p-10 text-center text-body text-ink-600">مفيش نتايج.</Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="hidden w-full text-start md:table">
            <thead className="bg-bg-soft text-caption-medium text-ink-600">
              <tr>
                <th className="px-5 py-3 text-start font-medium">المستخدم</th>
                <th className="px-5 py-3 text-start font-medium">الخطة</th>
                <th className="px-5 py-3 text-start font-medium">الحالة</th>
                <th className="px-5 py-3 text-start font-medium">التسجيل</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line-default">
              {users.data.items.map((user) => (
                <tr key={user.id} className="hover:bg-bg-soft/60">
                  <td className="px-5 py-3.5">
                    <UserIdentity user={user} />
                  </td>
                  <td className="px-5 py-3.5">
                    <PlanBadge code={user.planCode} />
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={user.status} />
                  </td>
                  <td className="px-5 py-3.5 text-caption text-ink-600">
                    {formatDate(user.createdAt)}
                  </td>
                  <td className="px-3">
                    <Link
                      to={`/admin/users/${user.id}`}
                      aria-label={`فتح ${user.name ?? user.phone ?? ''}`}
                      className="grid size-9 place-items-center rounded-full text-ink-400 hover:bg-bg-surface hover:text-ink-900"
                    >
                      <ChevronLeft className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line-default md:hidden">
            {users.data.items.map((user) => (
              <li key={user.id}>
                <Link
                  to={`/admin/users/${user.id}`}
                  className="flex items-center justify-between gap-3 px-4 py-4"
                >
                  <UserIdentity user={user} />
                  <div className="flex flex-col items-end gap-1.5">
                    <PlanBadge code={user.planCode} />
                    {user.status === 'SUSPENDED' && <StatusBadge status={user.status} />}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            السابق
          </Button>
          <span className="tabular text-caption text-ink-600">
            {page} من {pages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= pages}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            التالي
          </Button>
        </div>
      )}
    </>
  );
}

function UserIdentity({ user }: { user: AdminUserRow }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-body-strong text-brand-600">
        {user.name?.charAt(0) ?? '؟'}
      </span>
      <div className="min-w-0">
        <p className="truncate text-body-strong">
          {user.name ?? 'بدون اسم'}
          {user.role === 'ADMIN' && (
            <Badge tone="info" className="ms-2">
              أدمن
            </Badge>
          )}
        </p>
        <p dir="ltr" className="truncate text-end text-caption text-ink-600">
          {user.phone ? formatPhone(user.phone) : user.email}
        </p>
      </div>
    </div>
  );
}

export function PlanBadge({ code }: { code: AdminUserRow['planCode'] }) {
  return (
    <Badge tone={code === 'FREE' ? 'neutral' : code === 'PREMIUM' ? 'brand' : 'accent'}>
      {PLAN_NAMES[code]}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: AdminUserRow['status'] }) {
  return <Badge tone={status === 'ACTIVE' ? 'brand' : 'danger'}>{STATUS_LABELS[status]}</Badge>;
}
