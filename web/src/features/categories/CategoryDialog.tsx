import { useState, type SubmitEvent } from 'react';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Input } from '@/components/ui/Field';
import { useCreateCategory, useUpdateCategory } from '@/features/finance/hooks';
import { categoryName } from '@/features/finance/labels';
import { messageFor, type Category } from '@/lib/api/client';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { CategoryLookPicker } from './CategoryLookPicker';

export type CategoryTarget =
  { category: Category } | { kind: Category['kind']; parent?: Category | undefined };

export function CategoryDialog({
  target,
  onClose,
}: {
  target: CategoryTarget;
  onClose: () => void;
}) {
  const { t: tr } = useTranslation();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const editing = 'category' in target ? target.category : null;
  const parent = 'category' in target ? undefined : target.parent;
  const shownName = editing ? categoryName(editing) : '';
  const [name, setName] = useState(shownName);
  const [icon, setIcon] = useState<Category['icon']>(editing?.icon ?? parent?.icon ?? 'dots');
  const [tone, setTone] = useState<Category['tone']>(editing?.tone ?? parent?.tone ?? 'gray');
  const [archived, setArchived] = useState(editing?.archived ?? false);
  const mutation = editing ? update : create;

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const done = { onSuccess: onClose };
    const trimmed = name.trim();
    if (!trimmed) return;
    if ('category' in target) {
      const { category } = target;
      update.mutate(
        {
          id: category.id,
          body: {
            ...(trimmed === shownName ? {} : { name: trimmed }),
            icon,
            tone,
            ...(category.protected ? {} : { archived }),
          },
        },
        done,
      );
      return;
    }
    create.mutate(
      {
        name: trimmed,
        kind: target.kind,
        icon,
        tone,
        ...(parent ? { parentId: parent.id } : {}),
      },
      done,
    );
  };

  const title = editing
    ? tr('تعديل الفئة')
    : parent
      ? say(`فئة فرعية في ${categoryName(parent)}`, `Subcategory of ${categoryName(parent)}`)
      : tr('فئة جديدة');

  return (
    <Dialog open onClose={onClose} title={title}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Input
          label={tr('اسم الفئة')}
          value={name}
          maxLength={30}
          required
          onChange={(event) => setName(event.target.value)}
        />
        <CategoryLookPicker icon={icon} tone={tone} onIcon={setIcon} onTone={setTone} />
        {editing && !editing.protected && (
          <div className="flex min-h-11 items-center">
            <Checkbox
              label={tr('مؤرشفة: متظهرش وانت بتسجّل')}
              checked={archived}
              onChange={(event) => setArchived(event.target.checked)}
            />
          </div>
        )}
        <ErrorNote message={mutation.error ? messageFor(mutation.error) : null} />
        <Button type="submit" size="lg" loading={mutation.isPending} disabled={!name.trim()}>
          {tr('احفظ')}
        </Button>
      </form>
    </Dialog>
  );
}
