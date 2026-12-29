import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { useState } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Field';
import { useAdjustBalance } from '@/features/finance/hooks';
import { currencyLabel } from '@/features/finance/labels';
import { messageFor, type Account } from '@/lib/api/client';
import { toPoundsText } from '@/lib/format';
import { signedPounds } from './account-form';

export function AdjustDialog({ account, onClose }: { account: Account; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const adjust = useAdjustBalance();
  const [text, setText] = useState(toPoundsText(account.balance));
  const [error, setError] = useState<string>();

  const submit = () => {
    const balance = signedPounds(text);
    if (balance === null) {
      setError(say('اكتب رقم صحيح.', 'Enter a valid number.'));
      return;
    }
    adjust.mutate({ id: account.id, balance }, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={tr('عدّل الرصيد')}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button loading={adjust.isPending} onClick={submit}>
            {tr('احفظ الرصيد')}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <p className="text-body text-ink-600">
          {say(
            `اكتب الرصيد الحقيقي اللي في ${account.name} دلوقتي. الفرق هيتسجل كتعديل، ومش هيتحسب صرف ولا دخل.`,
            `Enter the actual balance in ${account.name} now. The difference will be recorded as an adjustment, not spending or income.`,
          )}
        </p>
        <Input
          label={tr('الرصيد الحقيقي')}
          inputMode="decimal"
          autoFocus
          value={text}
          error={error}
          addon={currencyLabel(account.currency)}
          onChange={(event) => {
            setText(event.target.value);
            setError(undefined);
          }}
        />
        <ErrorNote message={adjust.error ? messageFor(adjust.error) : null} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
