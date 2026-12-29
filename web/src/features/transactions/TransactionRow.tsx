import { joinDetails } from '@/lib/format';
import { useTranslation } from '@/lib/i18n/useTranslation';
import { Money } from '@/features/finance/Money';
import { TransactionIcon } from '@/features/finance/icons';
import {
  TYPE_LABEL,
  categoryLabel,
  signedAmount,
  transactionTitle,
} from '@/features/finance/labels';
import type { Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { translate, type Locale } from '@/lib/i18n/translations';

interface TransactionRowProps {
  transaction: Transaction;
  /** Signs a transfer from this account's side: money in or money out. */
  accountId?: string;
  onOpen?: (transaction: Transaction) => void;
  selected?: boolean;
  /** "time" under a day heading; "relative" says which day when it is not today. */
  when?: 'time' | 'relative';
}

function subtitle(
  transaction: Transaction,
  when: 'time' | 'relative',
  dates: ReturnType<typeof useTranslation>['dates'],
  locale: Locale,
) {
  const parts =
    transaction.type === 'TRANSFER'
      ? [
          `${transaction.account.name} ${locale === 'en' ? '→' : '←'} ${transaction.toAccount?.name ?? ''}`,
        ]
      : [
          transaction.category
            ? categoryLabel(transaction.category, locale)
            : translate(locale, TYPE_LABEL[transaction.type]),
          transaction.account.name,
        ];
  const day = dates.relativeDay(transaction.occurredAt);
  const moment =
    when === 'time' || day === translate(locale, 'النهارده')
      ? dates.time(transaction.occurredAt)
      : day;
  return joinDetails([...parts, moment]);
}

export function TransactionRow({
  transaction,
  accountId,
  onOpen,
  selected,
  when = 'time',
}: TransactionRowProps) {
  const { dates, locale, t } = useTranslation();
  const value = signedAmount(transaction, accountId);
  const note =
    transaction.type === 'REFUND'
      ? t('استرجاع')
      : transaction.refundedAmount > 0
        ? t('اترجع جزء')
        : null;
  const body = (
    <>
      <TransactionIcon transaction={transaction} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
        <span className="truncate text-body-strong">{transactionTitle(transaction)}</span>
        <span dir={locale === 'en' ? 'ltr' : 'rtl'} className="truncate text-caption text-ink-600">
          {subtitle(transaction, when, dates, locale)}
        </span>
      </span>
      <span className="flex flex-col items-end gap-0.5">
        <Money
          value={value}
          currency={transaction.currency}
          signed
          inline
          className={cn(transaction.type === 'TRANSFER' && !accountId && 'text-ink-600')}
        />
        {note && <span className="text-micro text-brand-600">{note}</span>}
      </span>
    </>
  );
  const className = cn(
    'flex w-full items-center gap-3 py-2 transition-colors',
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
