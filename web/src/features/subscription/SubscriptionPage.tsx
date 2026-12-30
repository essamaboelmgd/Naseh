import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getBillingOrders, messageFor, unwrap, type Plan } from '@/lib/api/client';
import { meQueryKey, useMe } from '@/features/auth/session-hooks';
import { Button } from '@/components/ui/Button';
import { ErrorNote } from '@/components/ui/Alert';
import { PageSpinner } from '@/components/ui/Spinner';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { usePlans, useStartTrial } from './hooks';
import { soldTerms } from './plan-copy';
import { SubscriptionCard } from './SubscriptionCard';
import { BuyDialog } from './BuyDialog';
import { GiftCode } from './GiftCode';
import { OrderRow } from './Orders';
import { PlanOffer } from './PlanOffer';

const PENDING_REFRESH_MS = 30_000;

export function SubscriptionPage() {
  const { t: tr } = useTranslation();
  const client = useQueryClient();
  const me = useMe();
  const plans = usePlans();
  const startTrial = useStartTrial();
  const orders = useQuery({
    queryKey: ['billing', 'orders'],
    queryFn: () => unwrap(getBillingOrders()),
    refetchInterval: (query) =>
      query.state.data?.orders.some((order) => order.status === 'PENDING')
        ? PENDING_REFRESH_MS
        : false,
  });
  const approvedId = orders.data?.orders.find((order) => order.status === 'APPROVED')?.id;
  useEffect(() => {
    if (approvedId) void client.invalidateQueries({ queryKey: meQueryKey });
  }, [approvedId, client]);
  const [buy, setBuy] = useState<Plan | null>(null);
  const [notice, setNotice] = useState('');
  if (me.isPending || plans.isPending || orders.isPending) return <PageSpinner />;
  if (!me.data || !plans.data || !orders.data || me.isError || plans.isError || orders.isError)
    return (
      <div className="flex flex-col gap-4">
        <ErrorNote message={tr('مقدرناش نجيب بيانات الاشتراك. جرّب تاني.')} />
        <Button
          onClick={() => {
            void me.refetch();
            void plans.refetch();
            void orders.refetch();
          }}
        >
          {tr('جرّب تاني')}
        </Button>
      </div>
    );
  const subscription = me.data.subscription;
  const person = me.data.user.name ?? me.data.user.email ?? me.data.user.phone ?? tr('حسابك');
  const pending = orders.data.orders.filter((order) => order.status === 'PENDING');
  const newest = orders.data.orders[0];
  const rejected = newest?.status === 'REJECTED' ? newest : undefined;
  const history = orders.data.orders.filter(
    (order) => order.status !== 'PENDING' && order.id !== rejected?.id,
  );
  const openBuy = (code: string) => {
    const plan = plans.data.plans.find((plan) => plan.code === code);
    if (pending.length) setNotice(tr('عندك طلب مستني المراجعة. راجعه فوق.'));
    else if (plan && soldTerms(plan).length) setBuy(plan);
    else setNotice(tr('الباقة دي مش متاحة للشراء دلوقتي. اختار باقة تانية.'));
  };
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      {pending.map((order) => (
        <OrderRow key={order.id} order={order} person={person} />
      ))}
      {rejected && <OrderRow order={rejected} person={person} onBuy={openBuy} />}
      <SubscriptionCard subscription={subscription} />
      {notice && (
        <p role="status" className="rounded-field bg-warning-50 px-4 py-3 text-caption-medium">
          {notice}
        </p>
      )}
      <section className="flex flex-col gap-4">
        <h2 className="text-h2">{tr('باقات ناصح')}</h2>
        <p className="text-body text-ink-600">{tr('ادفع بس لو عايز الذكاء الاصطناعي.')}</p>
        <ErrorNote message={startTrial.error ? messageFor(startTrial.error) : null} />
        {!plans.data.plans.length && <p>{tr('مفيش باقات متاحة دلوقتي.')}</p>}
        <div className="grid items-start gap-4 sm:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">
          {plans.data.plans.map((plan) => (
            <PlanOffer
              key={plan.code}
              plan={plan}
              current={plan.code === subscription.planCode}
              locked={pending.length > 0}
              onBuy={() => openBuy(plan.code)}
              trial={
                plan.code === 'PREMIUM' && subscription.trialAvailable
                  ? { pending: startTrial.isPending, onStart: () => startTrial.mutate() }
                  : undefined
              }
            />
          ))}
        </div>
      </section>
      <GiftCode />
      <details open={history.length <= 3}>
        <summary className="min-h-11 cursor-pointer py-3 text-h3">
          {tr('طلباتك السابقة')} <bdi dir="ltr">({history.length})</bdi>
        </summary>
        {history.length === 0 && (
          <p className="text-body text-ink-600">{tr('مفيش طلبات سابقة.')}</p>
        )}
        <div className="flex flex-col gap-3">
          {history.map((order) => (
            <OrderRow key={order.id} order={order} person={person} />
          ))}
        </div>
      </details>
      {buy && <BuyDialog key={buy.code} plan={buy} person={person} onClose={() => setBuy(null)} />}
    </div>
  );
}
