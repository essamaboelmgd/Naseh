import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { DayField } from '@/components/ui/DayField';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useAccounts } from '@/features/finance/hooks';
import { withRecordedAccount } from '@/features/finance/recorded-account';
import { currencyLabel } from '@/features/finance/labels';
import { MutationError } from '@/features/finance/MutationError';
import type { DebtDetail, DebtPayment, UpdateDebtPayment } from '@/lib/api/client';
import { toDateKey } from '@/lib/date-key';
import { toPoundsText } from '@/lib/format';
import { ErrorNote } from '@/components/ui/Alert';
import { correctionError } from '@/features/finance/correction-error';
import { todayKey } from '@/lib/date-key';
import { usePayDebt, useUpdatePayment } from './hooks';
import {
  initialPaymentState,
  toPayBody,
  validatePayment,
  type PaymentFormErrors,
  type PaymentFormState,
} from './payment-form';

export function PaymentDialog({
  debt,
  onClose,
  payment,
}: {
  debt: DebtDetail;
  onClose: () => void;
  payment?: DebtPayment;
}) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const pay = usePayDebt();
  const update = useUpdatePayment();
  const usable = (accounts.data?.accounts ?? []).filter(
    (account) => account.currency === debt.currency,
  );
  const [state, setState] = useState<PaymentFormState>(() =>
    payment
      ? {
          amount: toPoundsText(payment.amount),
          accountId: payment.account?.id ?? '',
          date: toDateKey(new Date(payment.occurredAt)),
          note: payment.note ?? '',
        }
      : initialPaymentState(debt.remaining, debt.account?.id ?? ''),
  );
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const lent = debt.direction === 'LENT';

  const set = <K extends keyof PaymentFormState>(key: K, value: PaymentFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    if (pay.isPending || update.isPending) return;
    const found = validatePayment(state, debt.remaining + (payment?.amount ?? 0));
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    if (payment) {
      const body: UpdateDebtPayment = {};
      const values = toPayBody(state);
      if (values.amount !== payment.amount) body.amount = values.amount;
      if (values.accountId !== (payment.account?.id ?? null)) body.accountId = values.accountId;
      if (values.note !== payment.note) body.note = values.note;
      if (state.date !== toDateKey(new Date(payment.occurredAt)))
        body.occurredAt = new Date(`${state.date}T12:00:00`).toISOString();
      if (Object.keys(body).length === 0) {
        onClose();
        return;
      }
      update.mutate({ id: debt.id, paymentId: payment.id, body }, { onSuccess: onClose });
    } else pay.mutate({ id: debt.id, body: toPayBody(state) }, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr(payment ? 'تعديل السداد' : 'سجّل سداد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={pay.isPending || update.isPending} onClick={submit}>
            {tr(payment ? 'احفظ التعديل' : 'سجّل السداد')}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Input
          label={tr('المبلغ')}
          inputMode="decimal"
          addon={currencyLabel(debt.currency)}
          value={state.amount}
          error={errors.amount}
          className="text-number-m tabular"
          onChange={(event) => {
            set('amount', event.target.value);
          }}
        />
        <Select
          label={tr(lent ? 'استلمتها في حساب' : 'سدّدتها من حساب')}
          value={state.accountId}
          options={[
            { value: '', label: tr('من غير حساب') },
            ...withRecordedAccount(usable, payment?.account),
          ]}
          onChange={(event) => {
            set('accountId', event.target.value);
          }}
        />
        <DayField
          label={tr('التاريخ')}
          value={state.date}
          error={errors.date}
          max={todayKey()}
          onChange={(value) => {
            set('date', value);
          }}
        />
        <Input
          label={tr('ملاحظة')}
          placeholder={tr('اختياري')}
          maxLength={280}
          value={state.note}
          onChange={(event) => {
            set('note', event.target.value);
          }}
        />
        <MutationError error={pay.error} />
        {update.error && <ErrorNote message={correctionError(update.error)} />}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
