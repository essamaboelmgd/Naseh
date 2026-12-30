import { CATEGORY_ICONS } from '@/features/finance/icon-maps';
import { TONE_CLASSES, TONES } from '@/features/finance/tones';
import type { Category } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { iconName, toneName } from './category-labels';

const ICONS = Object.keys(CATEGORY_ICONS) as Category['icon'][];

const cell = 'grid size-11 place-items-center rounded-sm border-2 [&_svg]:size-5';

export function CategoryLookPicker({
  icon,
  tone,
  onIcon,
  onTone,
}: {
  icon: Category['icon'];
  tone: Category['tone'];
  onIcon: (icon: Category['icon']) => void;
  onTone: (tone: Category['tone']) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <>
      <fieldset>
        <legend className="mb-2 text-caption-medium">{tr('اللون')}</legend>
        <div className="flex flex-wrap gap-2">
          {TONES.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={toneName(value)}
              aria-pressed={value === tone}
              onClick={() => onTone(value)}
              className={cn(
                cell,
                TONE_CLASSES[value],
                value === tone ? 'border-ink-900' : 'border-line-default',
              )}
            >
              <span aria-hidden className="size-4 rounded-full bg-current" />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-caption-medium">{tr('الأيقونة')}</legend>
        <div className="flex flex-wrap gap-2">
          {ICONS.map((value) => {
            const Icon = CATEGORY_ICONS[value];
            const active = value === icon;
            return (
              <button
                key={value}
                type="button"
                aria-label={iconName(value)}
                aria-pressed={active}
                onClick={() => onIcon(value)}
                className={cn(
                  cell,
                  active
                    ? cn('border-ink-900', TONE_CLASSES[tone])
                    : 'border-line-default text-ink-600',
                )}
              >
                <Icon aria-hidden />
              </button>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
