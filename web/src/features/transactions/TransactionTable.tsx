import { useTranslation } from '@/lib/i18n/useTranslation';
import { Fragment } from 'react';
import { TransactionIcon } from '@/features/finance/icons';
import {
  TYPE_LABEL,
  categoryLabel,
  signedAmount,
  transactionTitle,
} from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import type { Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';
import { cairoDateKey } from '@/lib/date-key';

const COLUMNS = [
  { label: 'الوصف', width: 'w-[30%]' },
  { label: 'الفئة', width: 'w-[18%]' },
  { label: 'الحساب', width: 'w-[16%]' },
  { label: 'التاريخ', width: 'w-[16%]' },
  { label: 'المبلغ', width: 'w-[20%]' },
];

export interface RowSelection {
  openId: string | null;
  onOpen: (transaction: Transaction) => void;
  /** Present while picking rows for a bulk action. */
  picked: ReadonlySet<string> | null;
  onPick: (transaction: Transaction) => void;
}

export function TransactionTable({
  items,
  openId,
  onOpen,
  picked,
  onPick,
}: RowSelection & { items: Transaction[] }) {
  const { t: translateCopy, dates } = useTranslation();
  return (
    <table className="w-full table-fixed border-collapse">
      <thead className="bg-bg-soft">
        <tr className="h-[46px]">
          {COLUMNS.map((column) => (
            <th
              key={column.label}
              scope="col"
              className={cn(
                'px-2 text-start text-caption-medium text-ink-600 first:ps-5 last:pe-5 last:text-left',
                column.width,
              )}
            >
              {translateCopy(column.label)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((transaction, index) => {
          const day = cairoDateKey(transaction.occurredAt);
          const previous = items[index - 1];
          const startsDay = !previous || cairoDateKey(previous.occurredAt) !== day;
          return (
            <Fragment key={transaction.id}>
              {startsDay && (
                <tr className="bg-bg-surface">
                  <th colSpan={5} className="px-5 py-2 text-start text-micro text-ink-400">
                    {dates.keyLong(day)}
                  </th>
                </tr>
              )}
              <Row
                transaction={transaction}
                selected={picked ? picked.has(transaction.id) : transaction.id === openId}
                picking={picked !== null}
                onSelect={picked ? onPick : onOpen}
              />
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function Row({
  transaction,
  selected,
  picking,
  onSelect,
}: {
  transaction: Transaction;
  selected: boolean;
  picking: boolean;
  onSelect: (transaction: Transaction) => void;
}) {
  const { dates, locale, t: translateCopy } = useTranslation();
  const title = transactionTitle(transaction);
  const cell = 'truncate px-2 first:ps-5 last:pe-5';
  return (
    <tr
      onClick={() => {
        onSelect(transaction);
      }}
      className={cn(
        'h-[65px] cursor-pointer border-b border-line-default text-body',
        selected ? 'bg-brand-50' : 'hover:bg-bg-soft',
      )}
    >
      <td className={cell}>
        <span className="flex items-center gap-3">
          {picking && (
            <input
              type="checkbox"
              checked={selected}
              readOnly
              aria-label={`${translateCopy('اختار')} ${title}`}
              className="size-5 shrink-0 accent-brand-500"
            />
          )}
          <TransactionIcon transaction={transaction} />
          <button
            type="button"
            aria-current={selected || undefined}
            className="truncate text-start text-body-strong"
          >
            {title}
          </button>
        </span>
      </td>
      <td className={cell}>
        <span className="inline-block max-w-full truncate rounded-pill bg-brand-50 px-2.5 py-1 text-caption text-brand-600">
          {transaction.category
            ? categoryLabel(transaction.category, locale)
            : translateCopy(TYPE_LABEL[transaction.type])}
        </span>
      </td>
      <td className={cell}>{transaction.account.name}</td>
      <td className={cn(cell, 'text-ink-600')}>
        {dates.dayShortMonth(transaction.occurredAt)} · {dates.time(transaction.occurredAt)}
      </td>
      <td className={cn(cell, 'text-left')}>
        <Money
          value={signedAmount(transaction)}
          currency={transaction.currency}
          signed
          inline
          className={cn(transaction.type === 'TRANSFER' && 'text-ink-600')}
        />
      </td>
    </tr>
  );
}
