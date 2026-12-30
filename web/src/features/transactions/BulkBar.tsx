import { categoryName } from '@/features/finance/labels';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SelectMenu } from '@/components/ui/SelectMenu';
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
      <SelectMenu
        title={translateCopy('انقلهم لفئة')}
        value=""
        disabled={categorize.isPending}
        options={(categories.data?.categories ?? [])
          .filter((category) => !category.archived)
          .map((category) => ({ value: category.id, label: categoryName(category) }))}
        onChange={(event) =>
          categorize.mutate({ ids, categoryId: event.target.value }, { onSuccess: onDone })
        }
        className="inline-flex h-11 items-center gap-2 rounded-pill bg-white/10 px-4 text-caption-medium text-white hover:bg-white/20"
      >
        {() => (
          <>
            {translateCopy('انقلهم لفئة…')}
            <ChevronDown className="size-4" aria-hidden />
          </>
        )}
      </SelectMenu>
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
