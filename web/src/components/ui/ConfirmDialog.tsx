import type { ReactNode } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { messageFor } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function ConfirmDialog({
  title,
  confirmLabel,
  children,
  busy,
  error,
  explain = messageFor,
  onConfirm,
  onClose,
}: {
  title: string;
  confirmLabel: string;
  children: ReactNode;
  busy: boolean;
  error: unknown;
  explain?: (error: unknown) => string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open onClose={onClose} title={title}>
      <div className="flex flex-col gap-5">
        <div className="text-body text-ink-600">{children}</div>
        <ErrorNote message={error ? explain(error) : null} />
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" loading={busy} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {t('رجوع')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
