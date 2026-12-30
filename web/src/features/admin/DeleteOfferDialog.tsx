import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { deleteAdminOffersById, messageFor, unwrap } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { AdminOffer } from './OffersPage';
import { useAdminMutation } from './parts/queries';

export function DeleteOfferDialog({ offer, onClose }: { offer: AdminOffer; onClose: () => void }) {
  const { t } = useTranslation();
  const remove = useAdminMutation(
    (id: string) => unwrap(deleteAdminOffersById({ path: { id } })),
    onClose,
  );
  return (
    <Dialog
      open
      onClose={onClose}
      title={say(`تمسح عرض ${offer.name}؟`, `Delete the offer ${offer.name}?`)}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('إلغاء')}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => remove.mutate(offer.id)}
          >
            {t('امسح العرض')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p>{t('العرض هيتمسح نهائي ومش هيظهر لحد. لو حد أخده قبل كده، المسح هيترفض.')}</p>
        <ErrorNote message={remove.error ? messageFor(remove.error) : null} />
      </div>
    </Dialog>
  );
}
