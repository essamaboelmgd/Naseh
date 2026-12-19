import { useTranslation } from '@/lib/i18n/useTranslation';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { usePaidOutside, useSkipRecurring, useUndoRecurring } from '@/features/finance/hooks';
import { MutationError } from '@/features/finance/MutationError';
import type { Recurring } from '@/lib/api/client';
import { PayDialog } from './PayDialog';

interface RecurringActionsProps {
  item: Recurring;
  showUndo?: boolean;
}

export function RecurringActions({ item, showUndo = false }: RecurringActionsProps) {
  const { t: tr } = useTranslation();
  const [paying, setPaying] = useState(false);
  const paidOutside = usePaidOutside();
  const skip = useSkipRecurring();
  const undo = useUndoRecurring();
  const finished = item.status === 'FINISHED';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {!finished && (
          <>
            <Button
              size="sm"
              onClick={() => {
                setPaying(true);
              }}
            >
              {tr('ادفع')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={paidOutside.isPending}
              onClick={() => {
                paidOutside.mutate(item.id);
              }}
            >
              {tr('اتدفع برّه')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={skip.isPending}
              onClick={() => {
                skip.mutate(item.id);
              }}
            >
              {tr('مش مستحق')}
            </Button>
          </>
        )}
        {showUndo && item.lastOccurrence && (
          <Button
            size="sm"
            variant="ghost"
            loading={undo.isPending}
            onClick={() => {
              undo.mutate(item.id);
            }}
          >
            {tr('تراجع')}
          </Button>
        )}
      </div>
      <MutationError error={paidOutside.error ?? skip.error ?? undo.error} />
      {paying && (
        <PayDialog
          item={item}
          onClose={() => {
            setPaying(false);
          }}
        />
      )}
    </div>
  );
}
