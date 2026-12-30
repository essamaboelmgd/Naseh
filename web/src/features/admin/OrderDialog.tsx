import { useState, type SubmitEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import { ErrorNote } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import {
  messageFor,
  postAdminOrdersByIdApprove,
  postAdminOrdersByIdRefund,
  postAdminOrdersByIdReject,
  unwrap,
  type AdminOrder,
} from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { ORDER_STATUS, orderPerson } from './order-labels';
import { FormGrid, SwitchRow } from './parts/form';
import { piastresOf, poundsText, wholeNumber } from './parts/form-values';
import { useAdminMutation } from './parts/queries';

type Action = 'approve' | 'reject' | 'refund';
const MAX_DAYS = 3660;

export function OrderDialog({ order, onClose }: { order: AdminOrder; onClose: () => void }) {
  const { t, dates } = useTranslation();
  const [action, setAction] = useState<Action | null>(null);
  const facts: [string, string | null][] = [
    ['الباقة', `${order.planName} · ${daysWord(order.days)}`],
    ['وقت الطلب', dates.date(order.createdAt)],
    ['طريقة الدفع', order.method],
    ['محوّل من', order.reference],
    ['كود الخصم', order.promoCode],
    ['ملاحظة الشخص', order.note],
    ['سبب القرار', order.reviewNote],
  ];
  return (
    <Dialog open onClose={onClose} title={t(orderPerson(order))}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <Money value={order.amount} size="l" />
          <Badge tone={ORDER_STATUS[order.status].tone}>
            {t(ORDER_STATUS[order.status].label)}
          </Badge>
        </div>
        {order.referenceReused && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-field bg-danger-50 px-4 py-3 text-caption-medium text-danger-600"
          >
            <TriangleAlert className="size-[18px] shrink-0" aria-hidden />
            {t('الرقم ده اتكتب في طلب شخص تاني. اتأكد إن التحويل وصل فعلًا قبل ما تفعّل.')}
          </p>
        )}
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {facts.map(
            ([label, value]) =>
              value && (
                <div key={label} className="min-w-0">
                  <dt className="text-caption text-ink-600">{t(label)}</dt>
                  <dd className="text-body break-words">
                    <bdi>{value}</bdi>
                  </dd>
                </div>
              ),
          )}
        </dl>
        {action ? (
          <DecisionForm
            order={order}
            action={action}
            onBack={() => setAction(null)}
            onDone={onClose}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {order.status === 'PENDING' && (
              <>
                <Button onClick={() => setAction('approve')}>{t('وصلت الفلوس، فعّل')}</Button>
                <Button variant="danger" onClick={() => setAction('reject')}>
                  {t('ارفض الطلب')}
                </Button>
              </>
            )}
            {order.status === 'APPROVED' && order.amount > 0 && (
              <Button variant="danger" onClick={() => setAction('refund')}>
                {t('سجّل استرجاع')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}

const CONFIRM: Record<Action, string> = {
  approve: 'فعّل الاشتراك',
  reject: 'أكّد الرفض',
  refund: 'أكّد الاسترجاع',
};

function DecisionForm({
  order,
  action,
  onBack,
  onDone,
}: {
  order: AdminOrder;
  action: Action;
  onBack: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [days, setDays] = useState(String(order.days));
  const [amount, setAmount] = useState(poundsText(order.amount));
  const [reason, setReason] = useState('');
  const [endSubscription, setEndSubscription] = useState(true);
  const dayCount = wholeNumber(days, 1, MAX_DAYS);
  const piastres = piastresOf(amount);
  const ready =
    action === 'approve' ? dayCount !== null && piastres !== null : reason.trim().length > 0;
  const decide = useAdminMutation(async () => {
    const path = { id: order.id };
    if (action === 'approve')
      return unwrap(
        postAdminOrdersByIdApprove({
          path,
          body: { days: dayCount ?? order.days, amount: piastres ?? order.amount },
        }),
      );
    if (action === 'reject')
      return unwrap(postAdminOrdersByIdReject({ path, body: { reason: reason.trim() } }));
    return unwrap(
      postAdminOrdersByIdRefund({ path, body: { reason: reason.trim(), endSubscription } }),
    );
  }, onDone);
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (ready && !decide.isPending) decide.mutate(undefined);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-field bg-bg-soft p-4">
      {action === 'approve' ? (
        <FormGrid>
          <Input
            label={t('المبلغ اللي وصل فعلًا')}
            inputMode="decimal"
            addon={t('ج.م')}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            error={piastres === null ? t('اكتب مبلغ صحيح') : undefined}
          />
          <Input
            label={t('عدد الأيام')}
            inputMode="numeric"
            value={days}
            onChange={(event) => setDays(event.target.value)}
            error={dayCount === null ? t('اكتب عدد من 1 لـ 3660') : undefined}
          />
        </FormGrid>
      ) : (
        <Input
          label={t('السبب اللي هيظهر للشخص')}
          required
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      )}
      {action === 'refund' && (
        <>
          <SwitchRow
            label={t('شيل أيام الطلب ده من الاشتراك')}
            hint={t('أيام أي طلب تاني بتفضل زي ما هي.')}
            checked={endSubscription}
            onChange={setEndSubscription}
          />
          <p className="text-caption text-ink-600">
            {t('ده بيسجّل الاسترجاع في الحسابات بس. رجّع الفلوس للشخص بنفسك.')}
          </p>
        </>
      )}
      <ErrorNote message={decide.error ? messageFor(decide.error) : null} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          variant={action === 'approve' ? 'primary' : 'danger'}
          loading={decide.isPending}
          disabled={!ready || decide.isPending}
        >
          {t(CONFIRM[action])}
        </Button>
        <Button variant="ghost" disabled={decide.isPending} onClick={onBack}>
          {t('رجوع')}
        </Button>
      </div>
    </form>
  );
}
