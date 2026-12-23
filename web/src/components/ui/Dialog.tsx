import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useTranslation } from '@/lib/i18n/useTranslation';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** The Figma recording sheet: a tall sheet on phones, with the title left to screen readers. */
  phoneSheet?: boolean;
}

/** Native <dialog>: focus trapping, Esc and the backdrop come from the browser. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  className,
  phoneSheet = false,
}: DialogProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        'm-auto max-h-[92dvh] w-[min(600px,calc(100vw-24px))] overflow-hidden rounded-lg bg-bg-surface p-0 text-ink-900 shadow-float',
        'backdrop:bg-ink-900/45',
        'max-sm:mb-0 max-sm:max-h-[85dvh] max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none',
        phoneSheet && 'max-sm:max-h-[85dvh]',
        className,
      )}
    >
      {open && (
        <div className="flex max-h-[85dvh] flex-col sm:max-h-[92dvh]">
          <span
            aria-hidden
            className="mx-auto mt-2.5 h-1.5 w-10 rounded-pill bg-line-default sm:hidden"
          />
          <header
            className={cn(
              'flex shrink-0 items-center justify-between gap-4 px-5 pt-3 pb-[18px] sm:px-7 sm:pt-7',
            )}
          >
            <h2 id={titleId} className="text-h2">
              {title}
            </h2>
            <button
              type="button"
              aria-label={t('اقفل')}
              onClick={onClose}
              className="grid size-10 place-items-center rounded-full text-ink-900 hover:bg-bg-soft"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>
          <div
            className={cn(
              'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-7',
              phoneSheet && 'max-sm:pt-4',
            )}
          >
            {children}
          </div>
          {footer && (
            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 px-5 pb-5 sm:px-7 sm:pb-7 [&>button]:h-[52px] [&>button]:rounded-field [&>button]:px-6 max-sm:[&>button]:flex-1">
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}
