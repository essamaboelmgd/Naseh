import { useTranslation } from '@/lib/i18n/useTranslation';
import { useNavigate } from 'react-router';
import { Bell, CalendarDays, ChartNoAxesCombined, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Trash2 } from 'lucide-react';
import { say } from '@/lib/i18n/ui-text';

export interface Notice {
  id: string;
  title: string;
  body: string;
  kind: 'BUDGET' | 'PRICE' | 'REMINDER' | 'GENERAL';
  read: boolean;
  /** A page of ours the notice is about. */
  link?: string | null;
  createdAt: string;
}

const styles = {
  BUDGET: [TriangleAlert, 'bg-amber-100 text-amber-700'],
  PRICE: [ChartNoAxesCombined, 'bg-amber-100 text-amber-700'],
  REMINDER: [CalendarDays, 'bg-violet-100 text-violet-700'],
  GENERAL: [Bell, 'bg-brand-50 text-brand-700'],
} as const;

export function NotificationRows({
  items,
  onRead,
  onDelete,
}: {
  items: Notice[];
  onRead: (id: string) => void;
  onDelete?: (item: Notice) => void;
}) {
  const navigate = useNavigate();
  const { t: tr, dates } = useTranslation();
  return (
    <div className="flex flex-col">
      {items.map((item) => {
        const [Icon, tone] = styles[item.kind];
        return (
          <div key={item.id} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onRead(item.id);
                if (item.link) void navigate(item.link);
              }}
              className={`flex w-full items-start gap-3 rounded-sm px-2.5 py-3 text-start ${item.read ? '' : 'bg-bg-soft'}`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-sm ${tone}`}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-strong">{item.title}</span>
                <span className="mt-1 block text-caption text-ink-600">{tr(item.body)}</span>
              </span>
              <span className="flex shrink-0 flex-col items-center gap-1 text-micro text-ink-400">
                {dates.time(item.createdAt)}
                {!item.read && (
                  <span className="size-2 rounded-full bg-brand-500" aria-label={tr('غير مقروء')} />
                )}
              </span>
            </button>
            {onDelete && (
              <Button
                size="icon"
                variant="ghost"
                aria-label={say(`امسح إشعار ${item.title}`, `Delete notification ${item.title}`)}
                onClick={() => onDelete(item)}
                icon={<Trash2 aria-hidden />}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
