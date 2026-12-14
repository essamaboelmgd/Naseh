import { Money } from '@/features/finance/Money';
import { TransactionIcon } from '@/features/finance/icons';
import { TYPE_LABEL, signedAmount, transactionTitle } from '@/features/finance/labels';
import type { Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { formatTime } from '@/lib/format';

interface TransactionRowProps {
  transaction: Transaction;
  /** Signs a transfer from this account's side: money in or money out. */
  accountId?: string;
  onOpen?: (transaction: Transaction) => void;
  selected?: boolean;
}

function subtitle(transaction: Transaction) {
  const parts =
    transaction.type === 'TRANSFER'
      ? [`${transaction.account.name} ← ${transaction.toAccount?.name ?? ''}`]
      : [transaction.category?.name ?? TYPE_LABEL[transaction.type], transaction.account.name];
  return [...parts, formatTime(transaction.occurredAt)].join(' · ');
}

export function TransactionRow({ transaction, accountId, onOpen, selected }: TransactionRowProps) {
  const value = signedAmount(transaction, accountId);
  const body = (
    <>
      <TransactionIcon transaction={transaction} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
        <span className="truncate text-body-strong">{transactionTitle(transaction)}</span>
        <span className="truncate text-caption text-ink-600">{subtitle(transaction)}</span>
      </span>
      <span className="flex flex-col items-end gap-0.5">
        <Money value={value} currency={transaction.currency} signed />
        {transaction.refundedAmount > 0 && (
          <span className="text-micro text-brand-600">اترجع جزء</span>
        )}
        {transaction.type === 'REFUND' && (
          <span className="text-micro text-brand-600">استرجاع</span>
        )}
      </span>
    </>
  );
  const className = cn(
    'flex w-full items-center gap-3 rounded-md px-3 py-3 transition-colors',
    selected ? 'bg-brand-50' : onOpen && 'hover:bg-bg-soft',
  );
  return onOpen ? (
    <button
      type="button"
      className={className}
      aria-current={selected || undefined}
      onClick={() => {
        onOpen(transaction);
      }}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
