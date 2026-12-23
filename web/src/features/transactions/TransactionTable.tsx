import { useTranslation } from '@/lib/i18n/useTranslation';
import { Badge } from '@/components/ui/Badge';
import { TransactionIcon } from '@/features/finance/icons';
import { TYPE_LABEL, categoryLabel, signedAmount, transactionTitle } from '@/features/finance/labels';
import { Money } from '@/features/finance/Money';
import type { Transaction } from '@/lib/api/client';
import { cn } from '@/lib/cn';

const COLUMNS = [
  { label: 'العملية', width: 'w-[25%]' },
  { label: 'الفئة', width: 'w-[14%]' },
  { label: 'الحساب', width: 'w-[12%]' },
  { label: 'التاريخ', width: 'w-[15%]' },
  { label: 'المصدر', width: 'w-[11%]' },
  { label: 'المبلغ', width: 'w-[23%]' },
];

const SOURCE_LABEL: Record<Transaction['source'], string> = { MANUAL: 'يدوي' };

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
  const { t: translateCopy } = useTranslation();
  return (
    <table className="w-full table-fixed border-collapse">
      <thead className="bg-bg-soft">
        <tr className="h-[46px]">
          {COLUMNS.map((column) => (
            <th
              key={column.label}
              scope="col"
              className={cn(
                'px-2 text-start text-caption-medium text-ink-600 first:ps-5 last:pe-5 last:text-end',
                column.width,
              )}
            >
              {translateCopy(column.label)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {items.map((transaction) => (
          <Row
            key={transaction.id}
            transaction={transaction}
            selected={picked ? picked.has(transaction.id) : transaction.id === openId}
            picking={picked !== null}
            onSelect={picked ? onPick : onOpen}
          />
        ))}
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
      <td className={cell}>{transaction.category ? categoryLabel(transaction.category, locale) : translateCopy(TYPE_LABEL[transaction.type])}</td>
      <td className={cell}>{transaction.account.name}</td>
      <td className={cn(cell, 'text-ink-600')}>
        {dates.dayShortMonth(transaction.occurredAt)} · {dates.time(transaction.occurredAt)}
      </td>
      <td className={cell}>
        <Badge>{translateCopy(SOURCE_LABEL[transaction.source])}</Badge>
      </td>
      <td className={cn(cell, 'text-end')}>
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
