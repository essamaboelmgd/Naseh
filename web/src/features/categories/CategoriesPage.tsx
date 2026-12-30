import { useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageError } from '@/components/ui/Alert';
import { PageSpinner } from '@/components/ui/Spinner';
import { useCategories } from '@/features/finance/hooks';
import { messageFor, type Category } from '@/lib/api/client';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { CategoryDialog, type CategoryTarget } from './CategoryDialog';
import { CategoryList } from './CategoryList';
import { DeleteCategoryDialog } from './DeleteCategoryDialog';

const KINDS: { kind: Category['kind']; title: string }[] = [
  { kind: 'EXPENSE', title: 'فئات المصاريف' },
  { kind: 'INCOME', title: 'فئات الدخل' },
];

export function CategoriesPage() {
  const { t: tr } = useTranslation();
  const categories = useCategories();
  const [target, setTarget] = useState<CategoryTarget | null>(null);
  const [removing, setRemoving] = useState<Category | null>(null);

  if (categories.isPending) return <PageSpinner />;
  if (categories.isError) return <PageError message={messageFor(categories.error)} />;
  const list = categories.data.categories;

  return (
    <>
      <PageHeader
        title={tr('الفئات')}
        description={tr('عدّل أسماء الفئات وشكلها، أو ضيف فئات فرعية.')}
      />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {KINDS.map(({ kind, title }) => (
          <CategoryList
            key={kind}
            title={tr(title)}
            categories={list.filter((category) => category.kind === kind)}
            onAdd={(parent) => setTarget({ kind, parent })}
            onEdit={(category) => setTarget({ category })}
            onDelete={setRemoving}
          />
        ))}
      </div>
      {target && <CategoryDialog target={target} onClose={() => setTarget(null)} />}
      {removing && (
        <DeleteCategoryDialog
          category={removing}
          parent={list.find((category) => category.id === removing.parentId)}
          hasChildren={list.some((category) => category.parentId === removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
