import { currencyLabel } from '@/features/finance/labels';
import { Check } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { formatPiastres } from '@/lib/format';
import type { OrganizerItem } from './organizer-api';
import { dueLabel } from './organizer-dates';
import { say } from '@/lib/i18n/ui-text';

const LABELS = {
  important: 'مهم',
  appointment: 'ميعاد',
};

function OrganizerRow({
  item,
  now,
  busy,
  onEdit,
  onToggle,
}: {
  item: OrganizerItem;
  now: Date;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const { t: tr } = useTranslation();
  const badge =
    item.priority === 'IMPORTANT'
      ? 'important'
      : item.kind === 'APPOINTMENT'
        ? 'appointment'
        : 'task';
  return (
    <li className="flex items-start gap-2.5 py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={item.completed}
        aria-label={say(`إكمال ${item.title}`, `Complete ${item.title}`)}
        disabled={busy}
        onClick={onToggle}
        className={cn(
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-xs border-2',
          item.completed
            ? 'border-brand-500 bg-brand-500 text-white'
            : 'border-line-default bg-bg-surface',
        )}
      >
        {item.completed && <Check className="size-4" aria-hidden />}
      </button>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label={say(`تعديل ${item.title}`, `Edit ${item.title}`)}
          className={cn(
            'text-start text-body-strong text-ink-900 hover:underline',
            item.completed && 'text-ink-400 line-through',
          )}
        >
          {item.title}
        </button>
        <p className="mt-0.5 text-caption text-ink-600">
          {[
            item.dueAt ? dueLabel(item.dueAt, now, item.kind === 'APPOINTMENT') : tr('بدون ميعاد'),
            item.amount !== null && item.currency
              ? formatPiastres(item.amount, currencyLabel(item.currency))
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {!item.completed && badge !== 'task' && (
        <Badge tone={badge === 'important' ? 'warning' : 'info'}>
          {badge === 'important' ? tr(LABELS.important) : tr(LABELS.appointment)}
        </Badge>
      )}
    </li>
  );
}

export function OrganizerGroup({
  title,
  items,
  now,
  busy,
  onEdit,
  onToggle,
}: {
  title: string;
  items: OrganizerItem[];
  now: Date;
  busy: boolean;
  onEdit: (item: OrganizerItem) => void;
  onToggle: (item: OrganizerItem) => void;
}) {
  const { t: tr } = useTranslation();
  return (
    <Card className="min-w-0 p-4 sm:p-[18px]">
      <section aria-label={title}>
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 className="text-h3">{title}</h2>
          <span className="grid size-6 place-items-center rounded-full bg-bg-soft text-caption-medium text-ink-600">
            {items.length}
          </span>
        </div>
        {items.length ? (
          <ul>
            {items.map((item) => (
              <OrganizerRow
                key={item.id}
                item={item}
                now={now}
                busy={busy}
                onEdit={() => onEdit(item)}
                onToggle={() => onToggle(item)}
              />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-caption text-ink-600">{tr('مفيش حاجة هنا دلوقتي.')}</p>
        )}
      </section>
    </Card>
  );
}
