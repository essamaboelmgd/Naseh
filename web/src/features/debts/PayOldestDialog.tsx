import { useTranslation } from '@/lib/i18n/useTranslation';
import { ErrorNote } from '@/components/ui/Alert';
import { Dialog } from '@/components/ui/Dialog';
import { Spinner } from '@/components/ui/Spinner';
import { messageFor } from '@/lib/api/client';
import { PaymentDialog } from './PaymentDialog';
import { useDebt } from './hooks';

/** Loads the debt a payment goes against, then shows the payment form. */
export function PayOldestDialog({ debtId, onClose }: { debtId: string; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const debt = useDebt(debtId);
  if (debt.data) return <PaymentDialog debt={debt.data} onClose={onClose} />;
  return (
    <Dialog open onClose={onClose} title={tr('سجّل سداد')}>
      {debt.isError ? (
        <ErrorNote message={messageFor(debt.error)} />
      ) : (
        <div className="grid place-items-center py-8">
          <Spinner />
        </div>
      )}
    </Dialog>
  );
}
