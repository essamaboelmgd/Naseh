import { ArrowDown, ArrowUp, Check, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import type { HabitProgress } from './habits-api';
import { ICONS } from './habit-icons';
import { streakText } from './habit-text';

const action =
  'grid size-11 shrink-0 place-items-center rounded-full text-ink-600 hover:bg-bg-soft hover:text-ink-900 disabled:opacity-30';

function Title({ habit, note }: { habit: HabitProgress; note?: string | undefined }) {
  const Icon = ICONS[habit.icon].icon;
  return (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-sm bg-brand-50 text-brand-600">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-strong">{habit.title}</span>
        <span className="text-caption text-ink-600">
          {streakText(habit.streak)}
          {note && ` · ${note}`}
        </span>
      </span>
    </>
  );
}

export function HabitRow({
  habit,
  checked,
  note,
  onToggle,
  onEdit,
  onDelete,
}: {
  habit: HabitProgress;
  checked: boolean;
  note?: string | undefined;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="flex items-center gap-1 pe-2">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={habit.title}
        onClick={onToggle}
        className="flex min-w-0 flex-1 items-center gap-3 p-3 text-start hover:bg-bg-soft"
      >
        <span
          aria-hidden
          className={cn(
            'grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors',
            checked ? 'border-brand-600 bg-brand-600 text-bg-surface' : 'border-ink-400',
          )}
        >
          {checked && <Check className="size-4" strokeWidth={3} />}
        </span>
        <Title habit={habit} note={note} />
      </button>
      <button
        type="button"
        aria-label={say(`تعديل ${habit.title}`, `Edit ${habit.title}`)}
        onClick={onEdit}
        className={action}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={say(`حذف ${habit.title}`, `Delete ${habit.title}`)}
        onClick={onDelete}
        className={action}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </li>
  );
}

export function OrderRow({
  habit,
  first,
  last,
  onMove,
}: {
  habit: HabitProgress;
  first: boolean;
  last: boolean;
  onMove: (by: -1 | 1) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <li className="flex items-center gap-3 p-3">
      <Title habit={habit} />
      <span className="ms-auto flex">
        <button
          type="button"
          aria-label={`${tr('لفوق')}: ${habit.title}`}
          disabled={first}
          onClick={() => onMove(-1)}
          className={action}
        >
          <ArrowUp className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={`${tr('لتحت')}: ${habit.title}`}
          disabled={last}
          onClick={() => onMove(1)}
          className={action}
        >
          <ArrowDown className="size-5" aria-hidden />
        </button>
      </span>
    </li>
  );
}
