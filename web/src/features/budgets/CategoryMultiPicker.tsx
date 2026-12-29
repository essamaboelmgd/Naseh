import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { Category } from '@/lib/api/client';
import { chipClass } from '@/components/ui/chip-style';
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
  const { t: tr } = useTranslation();
  const parents = categories.filter((category) => !category.parentId);
  const ordered = parents.flatMap((parent) => [
    parent,
    ...categories.filter((category) => category.parentId === parent.id),
  ]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body-strong">{tr('الفئات')}</legend>
      <div role="group" aria-label={tr('الفئات')} className="flex flex-wrap gap-2">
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
              className={chipClass(active, cn('ps-1.5', category.parentId && 'font-normal'))}
            >
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full [&_svg]:size-3.5',
                  active ? 'bg-white/15 text-white' : TONE_CLASSES[category.tone],
                )}
                aria-hidden
              >
                <Icon />
              </span>
              {categoryName(category)}
            </button>
          );
        })}
      </div>
      {error && <p className="text-caption text-danger-600">{error}</p>}
    </fieldset>
  );
}
