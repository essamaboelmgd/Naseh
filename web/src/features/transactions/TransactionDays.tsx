import { useTranslation } from '@/lib/i18n/useTranslation';
import { say } from '@/lib/i18n/ui-text';
import { Card } from '@/components/ui/Card';
import { formatSigned, transactionTitle } from '@/features/finance/labels';
import type { DayTotals, Transaction } from '@/lib/api/client';
import { fromDateKey } from '@/lib/date-key';
import { groupByDay } from './group-by-day';
import { TransactionRow } from './TransactionRow';
import type { RowSelection } from './TransactionTable';

/** The phone's list: one card of rows under each day. */
export function TransactionDays({
  items,
  days,
  onOpen,
  picked,
  onPick,
}: RowSelection & { items: Transaction[]; days: readonly DayTotals[] }) {
  const { dates } = useTranslation();
  const { t: translateCopy } = useTranslation();
  const totals = new Map(days.map((day) => [day.date, day]));
  return (
    <div className="flex flex-col gap-4">
      {groupByDay(items).map((group) => {
        const day = totals.get(group.key);
        const noon = fromDateKey(group.key).toISOString();
        return (
          <section key={group.key} aria-label={dates.day(noon)} className="flex flex-col gap-2">
            <h2 className="flex items-center justify-between gap-3 text-caption-medium text-ink-600">
              <span>{dates.shortDayName(noon)}</span>
              {day && (
                <span className="tabular" data-testid="day-net">
                  <bdi dir="ltr">{formatSigned(day.net)}</bdi> {translateCopy('ج.م')}
                </span>
              )}
            </h2>
            <Card className="px-4 py-1">
              {group.items.map((transaction) =>
                picked ? (
                  <label key={transaction.id} className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-brand-500"
                      aria-label={say(
                        `اختار ${transactionTitle(transaction)}`,
                        `Select ${transactionTitle(transaction)}`,
                      )}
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
        );
      })}
    </div>
  );
}
