import { useTranslation } from '@/lib/i18n/useTranslation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCount } from '@/lib/format';

interface PagerProps {
  page: number;
  pageSize: number;
  pages: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}

const circle =
  'grid size-10 place-items-center rounded-full border border-line-default bg-bg-surface hover:bg-bg-soft disabled:text-ink-400 disabled:hover:bg-bg-surface';

export function Pager({ page, pageSize, pages, shown, total, onPage }: PagerProps) {
  const { t: translateCopy } = useTranslation();
  return (
    <nav
      aria-label={translateCopy('الصفحات')}
      className="flex items-center justify-between gap-3 px-5 py-3.5"
    >
      <span className="tabular text-caption text-ink-600">
        {translateCopy('عرض')} {formatCount((page - 1) * pageSize + 1)}–
        {formatCount((page - 1) * pageSize + shown)} {translateCopy('من')} {formatCount(total)}
      </span>
      <div className="flex">
        <button
          type="button"
          aria-label={translateCopy('الأحدث')}
          className={circle}
          disabled={page <= 1}
          onClick={() => {
            onPage(page - 1);
          }}
        >
          <ChevronRight className="size-5 ltr:rotate-180" aria-hidden />
        </button>
        <button
          type="button"
          aria-label={translateCopy('الأقدم')}
          className={circle}
          disabled={page >= pages}
          onClick={() => {
            onPage(page + 1);
          }}
        >
          <ChevronLeft className="size-5 ltr:rotate-180" aria-hidden />
        </button>
      </div>
    </nav>
  );
}
