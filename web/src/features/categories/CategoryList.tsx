import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { IconBadge } from '@/features/finance/icons';
import { categoryName } from '@/features/finance/labels';
import type { Category } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface Actions {
  onAdd: (parent?: Category) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

export function CategoryList({
  title,
  categories,
  ...actions
}: Actions & { title: string; categories: readonly Category[] }) {
  const { t: tr } = useTranslation();
  const parents = categories.filter((category) => !category.parentId);
  return (
    <Card className="flex flex-col gap-2 p-4 sm:p-5">
      <CardHeader
        title={title}
        action={
          <Button variant="secondary" icon={<Plus />} onClick={() => actions.onAdd()}>
            {tr('ضيف فئة')}
          </Button>
        }
      />
      <ul aria-label={title} className="divide-y divide-line-default">
        {parents.map((parent) => (
          <li key={parent.id}>
            <Row category={parent} {...actions} />
            <ul>
              {categories
                .filter((category) => category.parentId === parent.id)
                .map((child) => (
                  <li key={child.id}>
                    <Row category={child} {...actions} />
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Row({ category, onAdd, onEdit, onDelete }: Actions & { category: Category }) {
  const { t: tr } = useTranslation();
  const name = categoryName(category);
  const sub = category.parentId !== null;
  return (
    <div className={cn('flex items-center gap-2 py-2', sub && 'ps-6')}>
      <IconBadge icon={CATEGORY_ICONS[category.icon]} tone={category.tone} size="sm" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
        <bdi className="truncate text-body-strong">{name}</bdi>
        {category.protected && <Badge tone="neutral">{tr('أساسية')}</Badge>}
        {category.archived && <Badge tone="warning">{tr('مؤرشفة')}</Badge>}
      </div>
      {!sub && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={say(`ضيف فئة فرعية في ${name}`, `Add a subcategory to ${name}`)}
          onClick={() => onAdd(category)}
        >
          <Plus aria-hidden />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={say(`تعديل ${name}`, `Edit ${name}`)}
        onClick={() => onEdit(category)}
      >
        <Pencil aria-hidden />
      </Button>
      {category.protected ? (
        <span aria-hidden className="size-11 shrink-0" />
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className="text-danger-600"
          aria-label={say(`مسح ${name}`, `Delete ${name}`)}
          onClick={() => onDelete(category)}
        >
          <Trash2 aria-hidden />
        </Button>
      )}
    </div>
  );
}
