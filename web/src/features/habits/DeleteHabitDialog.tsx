import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { MutationError } from '@/features/finance/MutationError';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { Habit } from './habits-api';
import { useHabitActions } from './habits-hooks';

export function DeleteHabitDialog({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const { t: tr } = useTranslation();
  const { remove } = useHabitActions();
  return (
    <Dialog
      open
      onClose={onClose}
      title={tr('حذف العادة')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => remove.mutate(habit.id, { onSuccess: onClose })}
          >
            {tr('أكد الحذف')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p>
          {say(
            `متأكد إنك عايز تحذف «${habit.title}»؟ سجل الأيام بتاعها كله هيتمسح معاها.`,
            `Delete “${habit.title}”? Its whole history will be deleted with it.`,
          )}
        </p>
        <MutationError error={remove.error} />
      </div>
    </Dialog>
  );
}
