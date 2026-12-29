import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { deleteAdminWaitlistById, messageFor, unwrap, type WaitlistEntry } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';

/** Honours the privacy page's promise to delete someone's waitlist details when they ask. */
export function RemoveWaitlistEntry({
  entry,
  onClose,
}: {
  entry: WaitlistEntry;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const queries = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(deleteAdminWaitlistById({ path: { id: entry.id } })),
    onSuccess: () => {
      void queries.invalidateQueries({ queryKey: ['admin', 'waitlist'] });
      onClose();
    },
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('حذف من قايمة الانتظار')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('إلغاء')}
          </Button>
          <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
            {t('حذف')}
          </Button>
        </>
      }
    >
      <p className="text-body">
        <b>{entry.name}</b> · <bdi dir="ltr">{entry.phone}</bdi>
      </p>
      <p className="mt-2 text-body text-ink-600">
        {t('بياناته هتتمسح نهائيًا ومكانه مش هيرجع. ترتيب الباقيين زي ما هو.')}
      </p>
      <ErrorNote message={remove.error ? t(messageFor(remove.error)) : null} />
    </Dialog>
  );
}
