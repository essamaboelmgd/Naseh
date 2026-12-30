import { useTranslation } from '@/lib/i18n/useTranslation';
import { Pencil, RotateCcw, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { useDeleteTransaction } from '@/features/finance/hooks';
import { messageFor, type Transaction } from '@/lib/api/client';
import { todayKey } from '@/lib/date-key';
import { toPoundsText } from '@/lib/format';
import { ManagedElsewhere } from './ManagedElsewhere';
import { managedPlace, placeForManager } from './managed-place';
import { useRecord } from './record-context';
import { RefundForm } from './RefundForm';

interface DetailActionsProps {
  transaction: Transaction;
  onClose: () => void;
}

export function DetailActions({ transaction, onClose }: DetailActionsProps) {
  const { t: translateCopy } = useTranslation();
  const record = useRecord();
  const remove = useDeleteTransaction();
  const [confirming, setConfirming] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const managed =
    placeForManager(transaction.managedBy, transaction.debt?.id) ?? managedPlace(remove.error);
  // A bill payment and a split expense keep their edit and refund; a debt payment changes in its debt.
  const ownedByDebt = transaction.managedBy === 'DEBT';
  const splittable = transaction.type === 'EXPENSE' && !managed;
  const canRefund =
    transaction.type === 'EXPENSE' && transaction.amount > transaction.refundedAmount;

  return (
    <div className="flex flex-col gap-2.5">
      {refunding && (
        <RefundForm
          transaction={transaction}
          onDone={() => {
            setRefunding(false);
          }}
        />
      )}
      {managed ? (
        <ManagedElsewhere place={managed} />
      ) : (
        <ErrorNote message={remove.error ? messageFor(remove.error) : null} />
      )}
      <div className="flex gap-2.5">
        {splittable && <SplitLink transaction={transaction} />}
        {!managed && (
          <Button
            variant="danger"
            className="flex-1"
            icon={<Trash2 />}
            loading={remove.isPending}
            onClick={() => {
              if (!confirming) {
                setConfirming(true);
                return;
              }
              remove.mutate(transaction.id, { onSuccess: onClose });
            }}
          >
            {confirming ? translateCopy('أكيد، امسحها') : translateCopy('امسح')}
          </Button>
        )}
      </div>
      {!ownedByDebt && (
        <div className="flex justify-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<Pencil />}
            onClick={() => {
              record({ editing: transaction });
            }}
          >
            {translateCopy('تعديل')}
          </Button>
          {canRefund && !refunding && (
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw />}
              onClick={() => {
                setRefunding(true);
              }}
            >
              {translateCopy('استرجاع')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Opens the bill splitter already filled with this expense; nothing is recorded twice. */
function SplitLink({ transaction }: { transaction: Transaction }) {
  const { t: translateCopy } = useTranslation();
  return (
    <Link
      to="/splits/new"
      state={{
        title: transaction.title ?? transaction.category?.name ?? '',
        amount: toPoundsText(transaction.amount),
        date: todayKey(new Date(transaction.occurredAt)),
      }}
      className={buttonClass({ variant: 'secondary', className: 'flex-1' })}
    >
      <Users className="size-[18px]" aria-hidden />
      {translateCopy('قسّمها')}
    </Link>
  );
}
