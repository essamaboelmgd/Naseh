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
}: {
  backTo: string;
  backLabel: string;
  actions?: ReactNode;
  main: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-2 text-caption-medium text-ink-600 hover:text-ink-900"
        >
          <ArrowRight className="size-4" aria-hidden />
          {backLabel}
        </Link>
        {actions && (
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto max-sm:[&>*]:flex-1">
            {actions}
          </div>
        )}
      </div>
      {footer}
      <div
        className={
          aside
            ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
            : 'grid gap-6'
        }
      >
        <div className="flex flex-col gap-6">{main}</div>
        {aside && <div className="flex flex-col gap-6">{aside}</div>}
      </div>
    </>
  );
}
