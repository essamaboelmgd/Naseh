import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Select } from '@/components/ui/Field';
import { useAccounts } from '@/features/finance/hooks';
import { MutationError } from '@/features/finance/MutationError';

interface SettleDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (accountId: string | null) => void;
  onClose: () => void;
}

/** Settling many debts at once: pick the account the money moves through, or none. */
export function SettleDialog({
  title,
  body,
  confirmLabel,
  pending,
  error,
  onSubmit,
  onClose,
}: SettleDialogProps) {
  const { t: tr } = useTranslation();
  const accounts = useAccounts();
  const [accountId, setAccountId] = useState('');

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" size="lg" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button
            loading={pending}
            onClick={() => {
              onSubmit(accountId || null);
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <p className="text-body text-ink-600">{body}</p>
        <Select
          label={tr('الحساب')}
          value={accountId}
          hint={tr('الفلوس اللي داخلة أو خارجة هتتسجل على الحساب ده.')}
          options={[
            { value: '', label: tr('من غير حساب') },
            ...(accounts.data?.accounts ?? []).map((account) => ({
              value: account.id,
              label: account.name,
            })),
          ]}
          onChange={(event) => {
            setAccountId(event.target.value);
          }}
        />
        <MutationError error={error} />
      </div>
    </Dialog>
  );
}
