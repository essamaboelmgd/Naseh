import { useTranslation } from '@/lib/i18n/useTranslation';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { NotificationRows } from './NotificationRows';
import { useNotificationActions, useNotifications } from './notifications-api';

export function NotificationBell({ className }: { className: string }) {
  const { t: tr } = useTranslation();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const query = useNotifications();
  const actions = useNotificationActions();
  useEffect(() => {
    if (!open) return;
    const pointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !box.current?.contains(event.target)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', pointer);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="relative" ref={box}>
      <button
        ref={trigger}
        type="button"
        className={className}
        aria-label={tr('التنبيهات')}
        aria-expanded={open}
        aria-controls="notification-popover"
        onClick={() => setOpen(!open)}
      >
        <Bell className="size-5" aria-hidden />
        {!!query.data?.unreadCount && (
          <span className="absolute top-0 end-0 size-2.5 rounded-full bg-brand-500" />
        )}
      </button>
      {open && (
        <section
          id="notification-popover"
          aria-label={tr('الإشعارات')}
          className="absolute end-[-42px] top-12 z-30 w-[min(420px,85vw)] rounded-lg border border-line-default bg-bg-surface p-4 shadow-float"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-h3">{tr('الإشعارات')}</h2>
            <button
              type="button"
              className="text-caption-medium text-brand-600"
              onClick={() => actions.all.mutate()}
              disabled={actions.all.isPending || !query.data?.unreadCount}
            >
              {tr('اعتبرهم مقروئين')}
            </button>
          </div>
          {query.data?.items.length ? (
            <NotificationRows
              items={query.data.items.slice(0, 4)}
              onRead={(id) => actions.read.mutate(id)}
            />
          ) : (
            <p className="py-4 text-caption text-ink-600">
              {query.isError ? tr('تعذّر تحميل الإشعارات') : tr('مفيش إشعارات دلوقت')}
            </p>
          )}
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="mt-3 block rounded-field border border-line-default py-2.5 text-center text-body-strong"
          >
            {tr('كل الإشعارات')}
          </Link>
        </section>
      )}
    </div>
  );
}
