import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

export interface MenuItem {
  label: string;
  icon: LucideIcon;
  to?: string;
  onSelect?: () => void;
  danger?: boolean;
}

interface MenuProps {
  label: string;
  trigger: ReactNode;
  triggerClassName: string;
  items: readonly MenuItem[];
  header?: ReactNode;
  /** `above` for triggers pinned to the bottom of the screen, such as the sidebar account card. */
  placement?: 'below' | 'above';
}

const itemClass =
  'flex h-11 w-full items-center gap-3 rounded-sm px-3 text-body-strong hover:bg-bg-soft';

/** A small card of links that opens under its trigger. */
export function Menu({
  label,
  trigger,
  triggerClassName,
  items,
  header,
  placement = 'below',
}: MenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      const escape = event instanceof KeyboardEvent && event.key === 'Escape';
      const outside = event.type === 'pointerdown' && !ref.current?.contains(event.target as Node);
      if (escape || outside) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={t(label)}
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
        }}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open && (
        <div
          className={cn(
            'absolute end-0 z-30 flex max-h-[min(70dvh,520px)] w-60 flex-col overflow-y-auto rounded-md border border-line-default bg-bg-surface p-2 shadow-float',
            placement === 'above' ? 'bottom-full mb-2' : 'top-full mt-2',
          )}
        >
          {header}
          {items.map((item) => {
            const content = (
              <>
                <item.icon className="size-[18px]" aria-hidden />
                {t(item.label)}
              </>
            );
            const className = cn(itemClass, item.danger && 'text-danger-500');
            const select = () => {
              setOpen(false);
              item.onSelect?.();
            };
            return item.to ? (
              <Link key={item.label} to={item.to} className={className} onClick={select}>
                {content}
              </Link>
            ) : (
              <button key={item.label} type="button" className={className} onClick={select}>
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
