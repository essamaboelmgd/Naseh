import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { postBillingOrdersByIdCancel, unwrap, type SubscriptionOrder } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorNote } from '@/components/ui/Alert';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import { useRefreshBilling } from './hooks';
import { billingError } from './billing-copy';

const STATUS = {
  PENDING: { label: 'مستني المراجعة', tone: 'warning' },
  APPROVED: { label: 'اتقبل', tone: 'brand' },
  REJECTED: { label: 'مرفوض', tone: 'danger' },
  CANCELED: { label: 'اتلغى', tone: 'neutral' },
  REFUNDED: { label: 'المبلغ اترجع', tone: 'neutral' },
} as const;

export function OrderRow({
  order,
  person,
  onBuy,
}: {
  order: SubscriptionOrder;
  person: string;
  onBuy?: (code: string) => void;
}) {
  const { t: tr, dates, locale } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const refresh = useRefreshBilling();
  const cancel = useMutation({
    mutationFn: () => unwrap(postBillingOrdersByIdCancel({ path: { id: order.id } })),
    onSuccess: async () => {
      setConfirm(false);
      await refresh();
    },
  });
  const details: [string, string | null][] = [
    ['كود الخصم', order.promoCode],
    ['طريقة الدفع', order.method],
    ['الرقم أو الاسم اللي حوّلت منه', order.reference],
    ['ملاحظة', order.note],
    ['سبب المراجعة', order.reviewNote],
  ];
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="flex flex-wrap items-center gap-2 text-h3">
            {locale === 'en' ? order.planNameEn : order.planName}
            <Badge tone={STATUS[order.status].tone}>{tr(STATUS[order.status].label)}</Badge>
          </h3>
          <p className="text-caption text-ink-600">
            {daysWord(order.days)} · {dates.date(order.createdAt)}
          </p>
        </div>
        <Money value={order.amount} size="m" />
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {details.map(
          ([label, value]) =>
            value && (
              <div key={label} className="min-w-0">
                <dt className="text-caption text-ink-600">{tr(label)}</dt>
                <dd className="text-body break-words">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ),
        )}
      </dl>
      {order.status === 'PENDING' && (
        <Button variant="secondary" className="self-start" onClick={() => setConfirm(true)}>
          {tr('الغي الطلب')}
        </Button>
      )}
      {order.status === 'REJECTED' && onBuy && (
        <Button variant="secondary" className="self-start" onClick={() => onBuy(order.planCode)}>
          {tr('ابعت طلب تاني')}
        </Button>
      )}
      <Dialog
        open={confirm}
        onClose={() => {
          if (!cancel.isPending) setConfirm(false);
        }}
        title={tr('تأكيد إلغاء الطلب')}
      >
        <div className="flex flex-col gap-4">
          <p>
            <bdi>{person}</bdi> · <Money value={order.amount} />
          </p>
          <ErrorNote message={billingError(cancel.error, tr)} />
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
            {tr('أكّد إلغاء الطلب')}
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}
