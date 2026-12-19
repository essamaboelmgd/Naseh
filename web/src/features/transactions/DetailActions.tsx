import { useTranslation } from '@/lib/i18n/useTranslation';
import { HandCoins, Pencil, RotateCcw, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-style';
import { useDeleteTransaction } from '@/features/finance/hooks';
import { messageFor, type Transaction } from '@/lib/api/client';
import { todayKey } from '@/lib/date-key';
import { toPoundsText } from '@/lib/format';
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
  const canRefund =
    transaction.type === 'EXPENSE' && transaction.amount > transaction.refundedAmount;

  if (transaction.debt) return <DebtNote debtId={transaction.debt.id} />;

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
      <ErrorNote message={remove.error ? messageFor(remove.error) : null} />
      <div className="flex gap-2.5">
        {transaction.type === 'EXPENSE' && <SplitLink transaction={transaction} />}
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
      </div>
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

function DebtNote({ debtId }: { debtId: string }) {
  const { t: translateCopy } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-3 rounded-field bg-bg-soft p-4">
      <p className="text-caption text-ink-600">
        {translateCopy('العملية دي تابعة لدين، فبتتعدل أو بتتمسح من صفحة الدين.')}
      </p>
      <Link to={`/debts/${debtId}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
        <HandCoins className="size-4" aria-hidden />
        {translateCopy('افتح الدين')}
      </Link>
    </div>
  );
}
