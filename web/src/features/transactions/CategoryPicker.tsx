import { useTranslation } from '@/lib/i18n/useTranslation';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { chipClass } from '@/components/ui/chip-style';
import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { categoryLabel } from '@/features/finance/labels';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { Category } from '@/lib/api/client';
import { NewCategory } from './NewCategory';

const PHONE_CHOICES = 6;

interface CategoryPickerProps {
  categories: readonly Category[];
  kind: Category['kind'];
  value: string | null;
  error?: string | undefined;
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

export function CategoryPicker({ categories, kind, value, error, onChange }: CategoryPickerProps) {
  const { t: translateCopy, locale } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const phone = useMediaQuery('(max-width: 639px)');
  const all = ordered(categories);
  const short = phone && !expanded;
  const shown = short
    ? all.filter((category, index) => index < PHONE_CHOICES || category.id === value)
    : all;
  return (
    <div className="flex flex-col gap-[18px] max-sm:gap-2.5">
      <div className="flex items-center justify-between">
        <span className="text-caption-medium max-sm:text-h3">{translateCopy('الفئة')}</span>
        {phone && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => {
              setExpanded((current) => !current);
            }}
            className="text-caption-medium text-brand-600"
          >
            {expanded ? translateCopy('أقل') : translateCopy('كل الفئات')}
          </button>
        )}
      </div>
      <div role="radiogroup" aria-label={translateCopy('الفئة')} className="flex flex-wrap gap-2">
        {shown.map((category) => {
          const Icon = CATEGORY_ICONS[category.icon];
          return (
            <button
              key={category.id}
              type="button"
              role="radio"
              aria-checked={category.id === value}
              onClick={() => {
                onChange(category.id);
              }}
              className={chipClass(category.id === value)}
            >
              <Icon aria-hidden />
              {categoryLabel(category, locale)}
            </button>
          );
        })}
        <button
          type="button"
          hidden={short}
          aria-expanded={adding}
          onClick={() => {
            setAdding((current) => !current);
          }}
          className={chipClass(false)}
        >
          <Plus aria-hidden />
          {translateCopy('فئة')}
        </button>
      </div>
      {adding && (
        <NewCategory
          kind={kind}
          onCreated={(id) => {
            setAdding(false);
            onChange(id);
          }}
        />
      )}
      {error && <p className="text-caption text-danger-500">{error}</p>}
    </div>
  );
}
