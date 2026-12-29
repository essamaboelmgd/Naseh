import { say } from '@/lib/i18n/ui-text';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { X } from 'lucide-react';
import { TransactionIcon } from '@/features/finance/icons';
import {
  TYPE_LABEL,
  categoryLabel,
  formatSigned,
  maskedNumber,
  signedAmount,
  transactionTitle,
} from '@/features/finance/labels';
import type { AccountRef, Transaction } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';
import { BudgetFact } from './BudgetFact';
import { DetailActions } from './DetailActions';
import { Fact } from './Fact';
import { NoteField } from './NoteField';

interface TransactionDetailProps {
  transaction: Transaction;
  onClose: () => void;
  /** The side panel carries its own title; the dialog already has one. */
  titled?: boolean;
}

export function TransactionDetail({
  transaction,
  onClose,
  titled = false,
}: TransactionDetailProps) {
  const { t: translateCopy } = useTranslation();
  return (
    <article aria-label={translateCopy('تفاصيل العملية')} className="flex flex-col gap-4">
      {titled && (
        <header className="flex items-center justify-between gap-3">
          <p className="text-h3">{translateCopy('تفاصيل العملية')}</p>
          <button
            type="button"
            aria-label={translateCopy('اقفل التفاصيل')}
            onClick={onClose}
            className="grid size-9 place-items-center rounded-full hover:bg-bg-soft"
          >
            <X className="size-5" />
          </button>
        </header>
      )}
      <Summary transaction={transaction} />
      <Facts transaction={transaction} />
      <NoteField key={transaction.id} transaction={transaction} />
      <DetailActions
        key={`actions-${transaction.id}`}
        transaction={transaction}
        onClose={onClose}
      />
    </article>
  );
}

function Summary({ transaction }: { transaction: Transaction }) {
  const { currency } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <TransactionIcon transaction={transaction} size="lg" />
      <h2 className="mt-1 text-h2">{transactionTitle(transaction)}</h2>
      <p className="tabular flex items-baseline justify-center gap-1.5">
        <span dir="ltr" className="text-number-xl">
          {formatSigned(signedAmount(transaction))}
        </span>
        <span className="text-caption-medium text-ink-600">{currency(transaction.currency)}</span>
      </p>
    </div>
  );
}

function AccountName({ account }: { account: AccountRef }) {
  const number = maskedNumber(account.numberLast4);
  return (
    <>
      {account.name}
      {number && (
        <span dir="ltr" className="ms-1.5 font-normal text-ink-600">
          {number}
        </span>
      )}
    </>
  );
}

function Facts({ transaction }: { transaction: Transaction }) {
  const { dates, locale, t: translateCopy, currency } = useTranslation();
  const money = (value: number) => `${formatAmount(value)} ${currency(transaction.currency)}`;
  return (
    <dl className="flex flex-col">
      <Fact label={transaction.type === 'TRANSFER' ? say('من', 'From') : translateCopy('الحساب')}>
        <AccountName account={transaction.account} />
      </Fact>
      {transaction.toAccount && (
        <Fact label={translateCopy('إلى')}>
          <AccountName account={transaction.toAccount} />
        </Fact>
      )}
      {transaction.category && (
        <Fact label={translateCopy('الفئة')}>{categoryLabel(transaction.category, locale)}</Fact>
      )}
      <Fact label={translateCopy('التاريخ')}>
        {dates.weekday(transaction.occurredAt)} · {dates.time(transaction.occurredAt)}
      </Fact>
      <Fact label={translateCopy('النوع')}>{translateCopy(TYPE_LABEL[transaction.type])}</Fact>
      <BudgetFact transaction={transaction} />
      {transaction.fee > 0 && <Fact label={translateCopy('الرسوم')}>{money(transaction.fee)}</Fact>}
      {transaction.toAmount !== null && transaction.toAccount && (
        <Fact label={translateCopy('وصل')}>{formatAmount(transaction.toAmount)}</Fact>
      )}
      {transaction.refundedAmount > 0 && (
        <Fact label={translateCopy('اترجع منها')}>{money(transaction.refundedAmount)}</Fact>
      )}
      {transaction.excludeFromStats && (
        <Fact label={translateCopy('الإحصائيات')}>{translateCopy('مش محسوبة')}</Fact>
      )}
    </dl>
  );
}
