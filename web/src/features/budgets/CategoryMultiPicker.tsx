import type { Category } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { TONE_CLASSES } from '@/features/finance/tones';

interface Props {
  categories: readonly Category[];
  value: readonly string[];
  onToggle: (id: string) => void;
  error?: string | undefined;
}

export function CategoryMultiPicker({ categories, value, onToggle, error }: Props) {
  const parents = categories.filter((category) => !category.parentId);
  const ordered = parents.flatMap((parent) => [
    parent,
    ...categories.filter((category) => category.parentId === parent.id),
  ]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body-strong">الفئات</legend>
      <div role="group" aria-label="الفئات" className="flex flex-wrap gap-2">
        {ordered.map((category) => {
          const Icon = CATEGORY_ICONS[category.icon];
          const active = value.includes(category.id);
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onToggle(category.id);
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
      {error && <p className="text-caption text-danger-500">{error}</p>}
    </fieldset>
  );
}
