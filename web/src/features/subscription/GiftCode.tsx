import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { postBillingRedeem, unwrap } from '@/lib/api/client';
import { Input } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { ErrorNote } from '@/components/ui/Alert';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useRefreshBilling } from './hooks';
import { billingError } from './billing-copy';

export function GiftCode() {
  const { t: tr } = useTranslation();
  const [code, setCode] = useState('');
  const refresh = useRefreshBilling();
  const redeem = useMutation({
    mutationFn: () => unwrap(postBillingRedeem({ body: { code: code.trim() } })),
    onSuccess: refresh,
  });
  return (
    <form
      className="flex max-w-md flex-col gap-3 rounded-md border border-line-default bg-bg-surface p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.trim() && !redeem.isPending) redeem.mutate();
      }}
    >
      <Input
        label={tr('معاك كوبون هدية؟')}
        dir="ltr"
        value={code}
        maxLength={32}
        disabled={redeem.isPending}
        onChange={(event) => {
          setCode(event.target.value);
          redeem.reset();
        }}
      />
      <ErrorNote message={billingError(redeem.error, tr)} />
      {redeem.isSuccess && (
        <p role="status" className="text-body-strong text-brand-600">
          {tr('الهدية اتفعّلت')}
        </p>
      )}
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        loading={redeem.isPending}
        disabled={!code.trim() || redeem.isPending}
      >
        {tr('فعّل الهدية')}
      </Button>
    </form>
  );
}
