import type { Category } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { TONE_CLASSES } from '@/features/finance/tones';

interface CategoryPickerProps {
  categories: readonly Category[];
  value: string | null;
  onChange: (id: string) => void;
}

/** Parents first, each followed by its subcategories, so the order reads like a tree. */
function ordered(categories: readonly Category[]) {
  const parents = categories.filter((category) => !category.parentId);
  return parents.flatMap((parent) => [
    parent,
    ...categories.filter((category) => category.parentId === parent.id),
  ]);
}

export function CategoryPicker({ categories, value, onChange }: CategoryPickerProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body-strong">الفئة</legend>
      <div role="radiogroup" aria-label="الفئة" className="flex flex-wrap gap-2">
        {ordered(categories).map((category) => {
          const Icon = CATEGORY_ICONS[category.icon];
          const active = category.id === value;
          return (
            <button
              key={category.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                onChange(category.id);
              }}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-pill border ps-1.5 pe-3.5 text-caption-medium transition-colors',
                active
                  ? 'border-ink-900 bg-ink-900 text-white'
                  : 'border-line-default bg-bg-surface text-ink-900 hover:border-ink-400',
                category.parentId && 'text-caption',
              )}
            >
              <span
                className={cn(
                  'grid size-7 place-items-center rounded-full [&_svg]:size-3.5',
                  active ? 'bg-white/15 text-white' : TONE_CLASSES[category.tone],
                )}
                aria-hidden
              >
                <Icon />
              </span>
              {category.name}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
