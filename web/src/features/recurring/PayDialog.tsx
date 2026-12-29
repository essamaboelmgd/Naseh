import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input, Select } from '@/components/ui/Field';
import { useAccounts, usePayRecurring } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { MutationError } from '@/features/finance/MutationError';
import type { Recurring } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';

export function PayDialog({ item, onClose }: { item: Recurring; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const pay = usePayRecurring();
  const usable = (accounts.data?.accounts ?? []).filter(
    (account) => account.currency === item.currency,
  );
  const [accountId, setAccountId] = useState(item.account?.id ?? '');
  const [amount, setAmount] = useState(toPoundsText(item.amount));
  const [errors, setErrors] = useState<{ accountId?: string; amount?: string }>({});
  const chosen = accountId || usable[0]?.id || '';

  const submit = () => {
    const parsed = parsePounds(amount);
    const found = {
      ...(chosen ? {} : { accountId: tr('اختار الحساب.') }),
      ...(parsed === null ? {} : { amount: tr('اكتب مبلغ أكبر من صفر.') }),
    };
    setErrors(found);
    if (Object.keys(found).length > 0 || parsed === null) return;
    pay.mutate(
      { id: item.id, body: { accountId: chosen, amount: parsed } },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={say(`ادفع ${item.name}`, `Pay ${item.name}`)}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={pay.isPending} onClick={submit}>
            {tr('ادفع')}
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
        <Select
          label={tr('ادفع من')}
          value={chosen}
          error={errors.accountId}
          options={[
            ...(usable.length === 0 ? [{ value: '', label: tr('مفيش حساب بنفس العملة') }] : []),
            ...usable.map((account) => ({ value: account.id, label: account.name })),
          ]}
          onChange={(event) => {
            setAccountId(event.target.value);
            setErrors({});
          }}
        />
        <Input
          label={tr('المبلغ')}
          inputMode="decimal"
          addon={currencyLabel(item.currency)}
          value={amount}
          error={errors.amount}
          className="text-number-m tabular"
          onChange={(event) => {
            setAmount(event.target.value);
            setErrors({});
          }}
        />
        <MutationError error={pay.error} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
