import { Card } from '@/components/ui/Card';
import { transactionTitle } from '@/features/finance/labels';
import type { Transaction } from '@/lib/api/client';
import { formatDay, formatShortDayName } from '@/lib/format';
import { groupByDay } from './group-by-day';
import { TransactionRow } from './TransactionRow';
import type { RowSelection } from './TransactionTable';

/** The phone's list: one card of rows under each day. */
export function TransactionDays({
  items,
  onOpen,
  picked,
  onPick,
}: RowSelection & { items: Transaction[] }) {
  return (
    <div className="flex flex-col gap-4">
      {groupByDay(items).map((group) => (
        <section key={group.key} aria-label={formatDay(group.date)} className="flex flex-col gap-2">
          <h2 className="text-caption-medium text-ink-600">{formatShortDayName(group.date)}</h2>
          <Card className="px-4 py-1">
            {group.items.map((transaction) =>
              picked ? (
                <label key={transaction.id} className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-brand-500"
                    aria-label={`اختار ${transactionTitle(transaction)}`}
                    checked={picked.has(transaction.id)}
                    onChange={() => {
                      onPick(transaction);
                    }}
                  />
                  <span className="min-w-0 flex-1">
                    <TransactionRow transaction={transaction} />
                  </span>
                </label>
              ) : (
                <TransactionRow key={transaction.id} transaction={transaction} onOpen={onOpen} />
              ),
            )}
          </Card>
        </section>
      ))}
    </div>
  );
}
