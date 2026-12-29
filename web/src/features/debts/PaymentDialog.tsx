import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { DayField } from '@/components/ui/DayField';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useAccounts } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { MutationError } from '@/features/finance/MutationError';
import type { DebtDetail } from '@/lib/api/client';
import { todayKey } from '@/lib/date-key';
import { usePayDebt } from './hooks';
import {
  initialPaymentState,
  toPayBody,
  validatePayment,
  type PaymentFormErrors,
  type PaymentFormState,
} from './payment-form';

export function PaymentDialog({ debt, onClose }: { debt: DebtDetail; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const pay = usePayDebt();
  const usable = (accounts.data?.accounts ?? []).filter(
    (account) => account.currency === debt.currency,
  );
  const [state, setState] = useState<PaymentFormState>(() =>
    initialPaymentState(debt.remaining, debt.account?.id ?? ''),
  );
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const lent = debt.direction === 'LENT';

  const set = <K extends keyof PaymentFormState>(key: K, value: PaymentFormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    const found = validatePayment(state, debt.remaining);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    pay.mutate({ id: debt.id, body: toPayBody(state) }, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr('سجّل سداد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={pay.isPending} onClick={submit}>
            {tr('سجّل السداد')}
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
            ...usable.map((account) => ({ value: account.id, label: account.name })),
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
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
