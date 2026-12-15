import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useRefund } from '@/features/finance/hooks';
import { messageFor, type Transaction } from '@/lib/api/client';
import { formatAmount, parsePounds } from '@/lib/format';

export function RefundForm({
  transaction,
  onDone,
}: {
  transaction: Transaction;
  onDone: () => void;
}) {
  const refund = useRefund();
  const [text, setText] = useState('');
  const remaining = transaction.amount - transaction.refundedAmount;

  return (
    <form
      className="flex flex-col gap-3 rounded-field border border-line-default p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const amount = text.trim() === '' ? undefined : (parsePounds(text) ?? -1);
        if (amount === -1) return;
        refund.mutate({ id: transaction.id, ...(amount ? { amount } : {}) }, { onSuccess: onDone });
      }}
    >
      <Input
        label="المبلغ اللي رجع"
        inputMode="decimal"
        placeholder={formatAmount(remaining)}
        hint="سيبه فاضي لو المبلغ كله رجع."
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <ErrorNote message={refund.error ? messageFor(refund.error) : null} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={refund.isPending}>
          سجّل الاسترجاع
        </Button>
        <Button variant="ghost" size="sm" onClick={onDone}>
          إلغاء
        </Button>
      </div>
    </form>
  );
}
