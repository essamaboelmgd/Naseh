import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

/**
 * Shared frame of every detail page: a back link with the page's actions beside it,
 * then the main card next to the secondary cards (stacked below on narrow screens).
 */
export function DetailShell({
  backTo,
  backLabel,
  actions,
  main,
  aside,
  footer,
  compactActions = false,
}: {
  backTo: string;
  backLabel: string;
  actions?: ReactNode;
  main: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  /** Keeps a single control beside the back link on phones instead of a full-width row. */
  compactActions?: boolean;
}) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
        >
          <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
          {backLabel}
        </Link>
        {actions && (
          <div
            className={
              compactActions
                ? 'flex items-center gap-2.5'
                : 'flex w-full flex-wrap items-center gap-2.5 sm:w-auto max-sm:[&>*]:flex-1'
            }
          >
            {actions}
          </div>
        )}
      </div>
      {footer}
      <div
        className={
          aside
            ? 'grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
            : 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6'
        }
      >
        <div className="flex min-w-0 flex-col gap-6">{main}</div>
        {aside && <div className="flex min-w-0 flex-col gap-6">{aside}</div>}
      </div>
    </>
  );
}
