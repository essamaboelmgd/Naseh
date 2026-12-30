import { useQuery } from '@tanstack/react-query';
import { Plus, ReceiptText, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { DayField } from '@/components/ui/DayField';
import { SearchField } from '@/components/ui/SearchField';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import { getAdminOrders, unwrap, type AdminOrder, type GetAdminOrdersData } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChargeDialog } from './ChargeDialog';
import { OrderDialog } from './OrderDialog';
import { ORDER_STATUS, orderPerson, type OrderStatus } from './order-labels';
import { FilterTabs } from './parts/FilterTabs';
import { Pager } from './parts/Pager';
import { QueryView } from './parts/QueryView';

const STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[];
const isStatus = (value: string | null): value is OrderStatus =>
  STATUSES.includes(value as OrderStatus);

export function OrdersPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [opened, setOpened] = useState<AdminOrder | null>(null);
  const [charging, setCharging] = useState(false);
  const asked = params.get('status');
  const status = isStatus(asked) ? asked : 'PENDING';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query: NonNullable<GetAdminOrdersData['query']> = {
    status,
    page,
    search: params.get('search') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };
  const orders = useQuery({
    queryKey: ['admin', 'orders', query],
    queryFn: () => unwrap(getAdminOrders({ query })),
    placeholderData: (previous) => previous,
  });
  const setFilter = (key: string, value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true },
    );
  return (
    <>
      <PageHeader
        title={t('طلبات الاشتراك')}
        description={t('راجع التحويل الأول، وبعدها فعّل الاشتراك.')}
        action={
          <Button onClick={() => setCharging(true)}>
            <Plus aria-hidden />
            {t('شحن مخصص')}
          </Button>
        }
      />
      <div className="mb-5 flex flex-col gap-4">
        <FilterTabs
          label={t('حالة الطلب')}
          value={status}
          onChange={(value) => setFilter('status', value)}
          tabs={STATUSES.map((value) => ({
            value,
            label: t(ORDER_STATUS[value].label),
            count: orders.data?.counts[value],
          }))}
        />
        <SearchField
          label={t('بحث')}
          placeholder={t('دوّر بالاسم أو الموبايل أو رقم التحويل')}
          value={params.get('search') ?? ''}
          onChange={(value) => setFilter('search', value)}
        />
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <DayField
            label={t('من تاريخ')}
            value={params.get('from') ?? ''}
            onChange={(value) => setFilter('from', value)}
          />
          <DayField
            label={t('لحد تاريخ')}
            value={params.get('to') ?? ''}
            onChange={(value) => setFilter('to', value)}
          />
        </div>
      </div>
      <QueryView query={orders}>
        {(data) => (
          <>
            <Card className="overflow-hidden">
              {data.items.length === 0 ? (
                <EmptyState
                  icon={<ReceiptText aria-hidden />}
                  title={t('مفيش طلبات هنا')}
                  body={t('لما حد يطلب اشتراك هيظهر هنا ومعاه رقم التحويل.')}
                />
              ) : (
                <ul className="divide-y divide-line-default">
                  {data.items.map((order) => (
                    <OrderRow key={order.id} order={order} onOpen={() => setOpened(order)} />
                  ))}
                </ul>
              )}
            </Card>
            <Pager
              {...data.meta}
              page={page}
              onChange={(next) => setFilter('page', String(next))}
            />
          </>
        )}
      </QueryView>
      {opened && <OrderDialog order={opened} onClose={() => setOpened(null)} />}
      {charging && <ChargeDialog onClose={() => setCharging(false)} />}
    </>
  );
}

function OrderRow({ order, onOpen }: { order: AdminOrder; onOpen: () => void }) {
  const { t, dates } = useTranslation();
  return (
    <li className="grid items-center gap-x-6 gap-y-3 px-5 py-4 md:grid-cols-[1.4fr_1fr_1.4fr_auto]">
      <div className="min-w-0">
        {order.user ? (
          <Link
            className="text-body-strong hover:text-brand-600 hover:underline"
            to={`/admin/users/${order.user.id}`}
          >
            {t(orderPerson(order))}
          </Link>
        ) : (
          <p className="text-body-strong text-ink-600">{t(orderPerson(order))}</p>
        )}
        <p className="text-caption text-ink-600">
          {order.planName} · {daysWord(order.days)} · {dates.date(order.createdAt)}
        </p>
      </div>
      <div>
        <Money value={order.amount} />
        {order.discount > 0 && (
          <p className="text-caption text-ink-600">
            {t('بدل')} <Money value={order.listPrice} className="text-caption line-through" />{' '}
            <bdi dir="ltr">{order.promoCode}</bdi>
          </p>
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-body">{order.method ?? t('من غير تحويل')}</p>
        {order.reference && (
          <p className="truncate text-caption text-ink-600">
            {t('محوّل من')} <bdi>{order.reference}</bdi>
          </p>
        )}
        {order.referenceReused && (
          <Badge tone="danger" className="mt-1">
            <TriangleAlert aria-hidden />
            {t('الرقم ده اتكتب في طلب شخص تاني')}
          </Badge>
        )}
      </div>
      <Button variant={order.status === 'PENDING' ? 'primary' : 'secondary'} onClick={onOpen}>
        {t(order.status === 'PENDING' ? 'راجع الطلب' : 'التفاصيل')}
      </Button>
    </li>
  );
}
