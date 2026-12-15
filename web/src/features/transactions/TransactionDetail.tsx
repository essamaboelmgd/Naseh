import { HandCoins, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorNote } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useDeleteTransaction, useRefund } from '@/features/finance/hooks';
import { TransactionIcon } from '@/features/finance/icons';
import {
  TYPE_LABEL,
  currencyLabel,
  signedAmount,
  transactionTitle,
} from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import { messageFor, type Transaction } from '@/lib/api/client';
import { formatAmount, formatDate, formatTime, parsePounds } from '@/lib/format';
import { useRecord } from './record-context';

interface TransactionDetailProps {
  transaction: Transaction;
  onClose: () => void;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-caption text-ink-600">{label}</dt>
      <dd className="text-body-strong text-end">{children}</dd>
    </div>
  );
}

export function TransactionDetail({ transaction, onClose }: TransactionDetailProps) {
  const record = useRecord();
  const remove = useDeleteTransaction();
  const refund = useRefund();
  const [confirming, setConfirming] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [refundText, setRefundText] = useState('');
  const remaining = transaction.amount - transaction.refundedAmount;
  const canRefund = transaction.type === 'EXPENSE' && remaining > 0;
  const error = remove.error ?? refund.error;

  return (
    <article aria-label="تفاصيل العملية" className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-3">
        <TransactionIcon transaction={transaction} />
        <button
          type="button"
          aria-label="اقفل التفاصيل"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-full text-ink-600 hover:bg-bg-soft"
        >
          <X className="size-5" />
        </button>
      </header>
      <div className="flex flex-col gap-1">
        <p className="text-caption text-ink-600">{TYPE_LABEL[transaction.type]}</p>
        <h2 className="text-h2">{transactionTitle(transaction)}</h2>
        <Money
          value={signedAmount(transaction)}
          currency={transaction.currency}
          size="l"
          signed
          className="mt-2"
        />
      </div>

      <dl className="divide-y divide-line-default border-y border-line-default">
        <Fact label="التاريخ">
          {formatDate(transaction.occurredAt)} · {formatTime(transaction.occurredAt)}
        </Fact>
        <Fact label={transaction.type === 'TRANSFER' ? 'من' : 'الحساب'}>
          {transaction.account.name}
        </Fact>
        {transaction.toAccount && <Fact label="إلى">{transaction.toAccount.name}</Fact>}
        {transaction.category && <Fact label="الفئة">{transaction.category.name}</Fact>}
        {transaction.fee > 0 && (
          <Fact label="الرسوم">
            {formatAmount(transaction.fee)} {currencyLabel(transaction.currency)}
          </Fact>
        )}
        {transaction.toAmount !== null && transaction.toAccount && (
          <Fact label="وصل">{formatAmount(transaction.toAmount)}</Fact>
        )}
        {transaction.refundedAmount > 0 && (
          <Fact label="اترجع منها">
            {formatAmount(transaction.refundedAmount)} {currencyLabel(transaction.currency)}
          </Fact>
        )}
        {transaction.excludeFromStats && <Fact label="الإحصائيات">مش محسوبة</Fact>}
        {transaction.note && <Fact label="ملاحظة">{transaction.note}</Fact>}
      </dl>

      {refunding && (
        <form
          className="flex flex-col gap-3 rounded-md bg-bg-soft p-4"
          onSubmit={(event) => {
            event.preventDefault();
            const amount = refundText.trim() === '' ? undefined : (parsePounds(refundText) ?? -1);
            if (amount === -1) return;
            refund.mutate(
              { id: transaction.id, ...(amount ? { amount } : {}) },
              {
                onSuccess: () => {
                  setRefunding(false);
                },
              },
            );
          }}
        >
          <Input
            label="المبلغ اللي رجع"
            inputMode="decimal"
            placeholder={formatAmount(remaining)}
            hint="سيبه فاضي لو المبلغ كله رجع."
            value={refundText}
            onChange={(event) => {
              setRefundText(event.target.value);
            }}
          />
          <div className="flex gap-2">
            <Button type="submit" variant="brand" size="sm" loading={refund.isPending}>
              سجّل الاسترجاع
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRefunding(false);
              }}
            >
              إلغاء
            </Button>
          </div>
        </form>
      )}

      <ErrorNote message={error ? messageFor(error) : null} />

      {transaction.debt ? (
        <div className="flex flex-col gap-3 rounded-md bg-bg-soft p-4">
          <p className="text-caption text-ink-600">
            العملية دي تابعة لدين، فبتتعدل أو بتتمسح من صفحة الدين.
          </p>
          <Link
            to={`/debts/${transaction.debt.id}`}
            className="inline-flex h-9 items-center gap-1.5 self-start rounded-pill border border-line-default bg-bg-surface px-4 text-caption-medium hover:bg-bg-soft"
          >
            <HandCoins className="size-4" aria-hidden />
            افتح الدين
          </Link>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<Pencil className="size-4" />}
            onClick={() => {
              record({ editing: transaction });
            }}
          >
            تعديل
          </Button>
          {canRefund && !refunding && (
            <Button
              variant="secondary"
              size="sm"
              icon={<RotateCcw className="size-4" />}
              onClick={() => {
                setRefunding(true);
              }}
            >
              استرجاع
            </Button>
          )}
          {confirming ? (
            <Button
              variant="danger"
              size="sm"
              loading={remove.isPending}
              onClick={() => {
                remove.mutate(transaction.id, { onSuccess: onClose });
              }}
            >
              أكيد، امسحها
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 className="size-4" />}
              className="text-danger-500"
              onClick={() => {
                setConfirming(true);
              }}
            >
              مسح
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
