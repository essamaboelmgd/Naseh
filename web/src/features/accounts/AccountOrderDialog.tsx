import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ErrorNote } from '@/components/ui/Alert';
import { FINANCE } from '@/features/finance/hooks';
import { messageFor, type Account } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { orderAccounts } from './account-management-api';

export function AccountOrderDialog({
  accounts,
  onClose,
}: {
  accounts: Account[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [ordered, setOrdered] = useState(accounts.filter((a) => !a.archived));
  const save = useMutation({
    mutationFn: () => orderAccounts(ordered.map((a) => a.id)),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [FINANCE] });
      onClose();
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: [FINANCE, 'accounts'] });
    },
  });
  const move = (index: number, direction: -1 | 1) => {
    setOrdered((current) => {
      const next = [...current];
      const item = next[index];
      const other = next[index + direction];
      if (!item || !other) return current;
      next[index] = other;
      next[index + direction] = item;
      return next;
    });
  };
  return (
    <Dialog
      open
      title={t('ترتيب الحسابات')}
      onClose={onClose}
      footer={
        <Button loading={save.isPending} onClick={() => save.mutate()}>
          {t('احفظ')}
        </Button>
      }
    >
      <ol className="flex flex-col gap-2">
        {ordered.map((account, index) => (
          <li key={account.id} className="flex items-center gap-2 rounded-sm bg-bg-soft p-2">
            <span className="min-w-0 flex-1 truncate">
              <bdi>{account.name}</bdi>
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={index === 0 || save.isPending}
              aria-label={`${t('حرّك لفوق')} · ${account.name}`}
              onClick={() => move(index, -1)}
            >
              <ArrowUp className="size-4" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={index === ordered.length - 1 || save.isPending}
              aria-label={`${t('حرّك لتحت')} · ${account.name}`}
              onClick={() => move(index, 1)}
            >
              <ArrowDown className="size-4" />
            </Button>
          </li>
        ))}
      </ol>
      <ErrorNote message={save.error ? t(messageFor(save.error)) : null} />
    </Dialog>
  );
}
