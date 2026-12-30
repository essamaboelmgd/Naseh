import { Check } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ApiError,
  getBillingMethods,
  postBillingQuote,
  postBillingOrders,
  unwrap,
  type Plan,
  type QuoteRequest,
} from '@/lib/api/client';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { ErrorNote } from '@/components/ui/Alert';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Money } from '@/features/finance/Money';
import { daysWord } from '@/features/recurring/recurring-labels';
import { cn } from '@/lib/cn';
import { billingError } from './billing-copy';
import { soldTerms } from './plan-copy';
import { ChoiceCard } from './ChoiceCard';
import { PaymentMethods } from './PaymentMethods';
import { useRefreshBilling } from './hooks';

const STEP_LABELS = ['المدة والكود', 'حوّل الفلوس', 'ابعت الطلب'];

export function BuyDialog({
  plan,
  person,
  onClose,
}: {
  plan: Plan;
  person: string;
  onClose: () => void;
}) {
  const { t: tr, locale } = useTranslation();
  const terms = soldTerms(plan);
  const [term, setTerm] = useState<QuoteRequest['term']>(terms[0]?.value ?? 'MONTH');
  const [code, setCode] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [step, setStep] = useState(1);
  const [methodId, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState(false);
  const refresh = useRefreshBilling();
  const quote = useQuery({
    queryKey: ['billing', 'quote', plan.code, term, appliedCode],
    queryFn: () =>
      unwrap(
        postBillingQuote({
          body: { planCode: plan.code, term, ...(appliedCode ? { promoCode: appliedCode } : {}) },
        }),
      ),
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: step === 1,
  });
  const methods = useQuery({
    queryKey: ['billing', 'methods'],
    queryFn: () => unwrap(getBillingMethods()),
    enabled: step === 2,
  });
  const selected = methods.data?.methods.find((method) => method.id === methodId);
  const order = useMutation({
    mutationFn: () => {
      if (!quote.data || quote.isError || quote.isFetching)
        throw new ApiError(409, 'PRICE_CHANGED', '');
      return unwrap(
        postBillingOrders({
          body: {
            planCode: plan.code,
            term,
            expectedAmount: quote.data.amount,
            ...(quote.data.promoCode ? { promoCode: quote.data.promoCode } : {}),
            ...(quote.data.amount > 0 ? { methodId, reference: reference.trim() } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
          },
        }),
      );
    },
    onSuccess: async () => {
      setSent(true);
      await refresh();
    },
    onError: async (error) => {
      if (error instanceof ApiError && error.code === 'PRICE_CHANGED') {
        setStep(1);
        setNotice(tr('السعر اتغير. حدّثنا السعر، راجع الإجمالي قبل ما تبعت.'));
        await quote.refetch();
      }
      if (error instanceof ApiError && error.code === 'ORDER_PENDING') await refresh();
      if (
        error instanceof ApiError &&
        error.code === 'VALIDATION_FAILED' &&
        error.details?.field === 'methodId'
      ) {
        setMethod('');
        setStep(2);
        await methods.refetch();
      }
    },
  });
  const busy = order.isPending;
  const priced = quote.data && !quote.isError && !quote.isFetching ? quote.data : null;
  const codeWaiting = code.trim() !== appliedCode;
  const applyCode = () => {
    setAppliedCode(code.trim());
    order.reset();
  };
  const goOn = () => {
    if (codeWaiting) applyCode();
    else if (priced) setStep(priced.amount === 0 ? 3 : 2);
  };
  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={locale === 'en' ? plan.nameEn : plan.name}
      className="max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none max-sm:[&>div]:h-dvh max-sm:[&>div]:max-h-dvh"
    >
      {sent ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600">
            <Check className="size-7" aria-hidden />
          </span>
          <p role="status" className="text-h3">
            {tr('طلبك وصل، بنراجعه ونفعّله')}
          </p>
          <p className="text-body text-ink-600">
            {tr('هتلاقي حالة الطلب في صفحة الاشتراك، وهيوصلك إشعار لما يتفعّل.')}
          </p>
          <Button block onClick={onClose}>
            {tr('اقفل')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <ol className="grid grid-cols-3 gap-2" aria-label={tr('خطوات الاشتراك')}>
            {STEP_LABELS.map((label, index) => (
              <li
                key={label}
                aria-current={step === index + 1 ? 'step' : undefined}
                className={cn(
                  'border-t-4 pt-2 text-caption-medium',
                  step > index
                    ? 'border-brand-500 text-ink-900'
                    : 'border-line-default text-ink-600',
                )}
              >
                {tr(label)}
              </li>
            ))}
          </ol>
          {notice && (
            <p role="status" className="rounded-field bg-warning-50 px-4 py-3 text-caption-medium">
              {notice}
            </p>
          )}
          {step === 1 && (
            <>
              <div
                role="radiogroup"
                aria-label={tr('مدة الاشتراك')}
                className="flex flex-col gap-2"
              >
                {terms.map((item) => (
                  <ChoiceCard
                    key={item.value}
                    name="term"
                    checked={term === item.value}
                    onSelect={() => {
                      setTerm(item.value);
                      order.reset();
                    }}
                  >
                    <span className="text-body-strong">
                      {item.value === 'CUSTOM' ? daysWord(plan.customDays ?? 0) : tr(item.label)}
                    </span>
                    <Money value={item.price} />
                  </ChoiceCard>
                ))}
              </div>
              <form
                className="flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  applyCode();
                }}
              >
                <div className="min-w-0 flex-1">
                  <Input
                    label={tr('كود خصم (اختياري)')}
                    dir="ltr"
                    autoCapitalize="characters"
                    autoComplete="off"
                    value={code}
                    maxLength={32}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </div>
                <Button type="submit" variant="secondary" disabled={!codeWaiting}>
                  {tr('طبّق الكود')}
                </Button>
              </form>
            </>
          )}
          {quote.isFetching && (
            <p role="status" className="text-caption text-ink-600">
              {tr('بنحسب السعر…')}
            </p>
          )}
          <ErrorNote message={billingError(quote.error, tr)} />
          {quote.isError && !appliedCode && (
            <Button variant="secondary" onClick={() => void quote.refetch()}>
              {tr('جرّب تاني')}
            </Button>
          )}
          {priced && (
            <dl className="flex flex-col gap-2 rounded-field bg-bg-soft p-4 text-body [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
              {priced.discount > 0 && (
                <>
                  <div>
                    <dt className="text-ink-600">{tr('السعر قبل الخصم')}</dt>
                    <dd>
                      <Money value={priced.listPrice} />
                    </dd>
                  </div>
                  <div className="text-brand-600">
                    <dt>{tr('الخصم')}</dt>
                    <dd>
                      <Money value={-priced.discount} signed className="text-brand-600" />
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-ink-600">{tr('المدة')}</dt>
                <dd className="text-body-strong">{daysWord(priced.days)}</dd>
              </div>
              <div className="items-baseline border-t border-line-default pt-2">
                <dt className="text-body-strong">{tr('الإجمالي')}</dt>
                <dd>
                  <Money value={priced.amount} size="m" />
                </dd>
              </div>
            </dl>
          )}
          {step === 1 && (
            <Button block disabled={!priced && !codeWaiting} onClick={goOn}>
              {tr('كمّل')}
            </Button>
          )}
          {step === 2 && (
            <>
              {methods.isPending && <p role="status">{tr('بنجيب طرق الدفع…')}</p>}
              <ErrorNote message={billingError(methods.error, tr)} />
              {methods.isError && (
                <Button onClick={() => void methods.refetch()}>{tr('جرّب تاني')}</Button>
              )}
              {methods.data && (
                <PaymentMethods
                  methods={methods.data.methods}
                  selectedId={methodId}
                  onSelect={setMethod}
                />
              )}
              {!!methods.data?.methods.length && (
                <Button block disabled={!selected} onClick={() => setStep(3)}>
                  {tr('حوّلت الفلوس، كمّل')}
                </Button>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <p className="text-body text-ink-600">
                {tr('الطلب باسم')} <bdi className="text-body-strong text-ink-900">{person}</bdi>
              </p>
              {quote.data && quote.data.amount > 0 && (
                <Input
                  label={tr('الرقم أو الاسم اللي حوّلت منه')}
                  hint={tr('عشان نلاقي تحويلك ونفعّل الاشتراك أسرع.')}
                  value={reference}
                  maxLength={200}
                  onChange={(event) => setReference(event.target.value)}
                />
              )}
              <Input
                label={tr('ملاحظة (اختياري)')}
                value={note}
                maxLength={1000}
                onChange={(event) => setNote(event.target.value)}
              />
              <Button
                block
                loading={busy}
                disabled={
                  busy || !priced || (priced.amount > 0 && (!reference.trim() || !methodId))
                }
                onClick={() => order.mutate()}
              >
                {tr('أكّد وابعت الطلب')}
              </Button>
            </>
          )}
          <ErrorNote message={billingError(order.error, tr)} />
          {step > 1 && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setStep(step === 3 && quote.data?.amount === 0 ? 1 : step - 1)}
            >
              {tr('ارجع')}
            </Button>
          )}
        </div>
      )}
    </Dialog>
  );
}
