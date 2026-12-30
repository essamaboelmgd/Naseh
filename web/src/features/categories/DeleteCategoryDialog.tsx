import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useDeleteCategory } from '@/features/finance/hooks';
import { categoryName } from '@/features/finance/labels';
import { messageFor, type Category } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';

export function DeleteCategoryDialog({
  category,
  parent,
  hasChildren,
  onClose,
}: {
  category: Category;
  parent: Category | undefined;
  hasChildren: boolean;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const remove = useDeleteCategory();
  const name = categoryName(category);
  const target = parent ? categoryName(parent) : tr('أخرى');
  return (
    <Dialog
      open
      onClose={onClose}
      title={say(`تمسح فئة ${name}؟`, `Delete the ${name} category?`)}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tr('إلغاء')}
          </Button>
          <Button
            variant="danger"
            loading={remove.isPending}
            onClick={() => remove.mutate(category.id, { onSuccess: onClose })}
          >
            {tr('امسح الفئة')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-body">
        <p>
          {say(
            `كل العمليات اللي في "${name}" هتتنقل لفئة "${target}". العمليات نفسها مش هتتمسح.`,
            `Every transaction in "${name}" moves to "${target}". The transactions themselves are not deleted.`,
          )}
        </p>
        {hasChildren && (
          <p>
            {say(
              `الفئات الفرعية اللي تحتها هتتمسح كمان، وعملياتها هتتنقل لـ"${target}".`,
              `Its subcategories are deleted too, and their transactions move to "${target}".`,
            )}
          </p>
        )}
        <p className="text-ink-600">
          {tr(
            'الفئة هتتشال من أي ميزانية أو التزام أو تقسيمة كانت فيها. ميزانية ملهاش غيرها هتفضل من غير فئة.',
          )}
        </p>
        <ErrorNote message={remove.error ? messageFor(remove.error) : null} />
      </div>
    </Dialog>
  );
}
