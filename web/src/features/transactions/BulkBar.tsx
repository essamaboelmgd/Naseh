import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useBulkCategorize, useBulkDelete, useCategories } from '@/features/finance/hooks';
import { messageFor } from '@/lib/api/client';
import { formatCount } from '@/lib/format';

export function BulkBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { t: translateCopy } = useTranslation();
  const categories = useCategories();
  const remove = useBulkDelete();
  const categorize = useBulkCategorize();
  const [confirming, setConfirming] = useState(false);
  const error = remove.error ?? categorize.error;

  return (
    <div
      role="region"
      aria-label={translateCopy('العمليات المحددة')}
      className="fixed inset-x-3 bottom-20 z-20 mx-auto flex max-w-2xl flex-wrap items-center gap-3 rounded-lg bg-ink-900 px-5 py-3 text-white shadow-float lg:bottom-6"
    >
      <span className="text-body-strong">
        {formatCount(ids.length)} {translateCopy('محددة')}
      </span>
      <label className="flex items-center gap-2 text-caption">
        <span className="sr-only">{translateCopy('انقلهم لفئة')}</span>
        <select
          className="h-9 rounded-pill bg-white/10 px-3 text-caption text-white"
          defaultValue=""
          disabled={categorize.isPending}
          onChange={(event) => {
            if (!event.target.value) return;
            categorize.mutate({ ids, categoryId: event.target.value }, { onSuccess: onDone });
          }}
        >
          <option value="" className="text-ink-900">
            {translateCopy('انقلهم لفئة…')}
          </option>
          {(categories.data?.categories ?? [])
            .filter((category) => !category.archived)
            .map((category) => (
              <option key={category.id} value={category.id} className="text-ink-900">
                {categoryName(category)}
              </option>
            ))}
        </select>
      </label>
      <Button
        variant="danger"
        size="sm"
        className="ms-auto"
        loading={remove.isPending}
        onClick={() => {
          if (!confirming) {
            setConfirming(true);
            return;
          }
          remove.mutate(ids, { onSuccess: onDone });
        }}
      >
        {confirming ? translateCopy('أكيد؟ امسحهم') : translateCopy('امسحهم')}
      </Button>
      {error && <p className="w-full text-caption text-danger-50">{messageFor(error)}</p>}
    </div>
  );
}
