import type { PersonStatement } from '@/lib/api/client';
import { formatAmount, formatDate } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

type Block = PersonStatement['currencies'][number];
type Entry = Block['entries'][number];

/**
 * How an entry moves the running balance (positive: the person owes the user).
 * Lending and being paid back on a borrowed debt raise it; borrowing and being paid on a lent
 * debt lower it.
 */
export function balanceEffect(entry: Pick<Entry, 'kind' | 'direction' | 'amount'>) {
  const raises =
    (entry.kind === 'DEBT' && entry.direction === 'LENT') ||
    (entry.kind === 'PAYMENT' && entry.direction === 'BORROWED');
  return raises ? entry.amount : -entry.amount;
}

export interface StatementRow {
  key: string;
  date: string;
  description: string;
  debit: string;
  credit: string;
  balance: string;
  balanceValue: number;
}

/** "500 عليه" when the person owes the user, "200 له" the other way round. */
export function formatBalance(value: number) {
  if (value === 0) return say('متساوي', 'Settled');
  return say(
    `${formatAmount(Math.abs(value))} ${value > 0 ? 'عليه' : 'له'}`,
    `${formatAmount(Math.abs(value))} ${value > 0 ? 'owed to you' : 'you owe'}`,
  );
}

function describe(entry: Entry) {
  if (entry.kind === 'DEBT') return entry.title;
  return say(`سداد · ${entry.title}`, `Payment · ${entry.title}`);
}

export function statementRows(block: Block): StatementRow[] {
  return block.entries.map((entry, index) => {
    const effect = balanceEffect(entry);
    return {
      key: `${entry.date}-${index}`,
      date: formatDate(entry.date),
      description: describe(entry),
      debit: effect > 0 ? formatAmount(effect) : '',
      credit: effect < 0 ? formatAmount(-effect) : '',
      balance: formatBalance(entry.runningBalance),
      balanceValue: entry.runningBalance,
    };
  });
}

export function statementTotals(block: Block) {
  const { totals } = block;
  return [
    { label: say('اللي سلّفته', 'You lent'), value: formatAmount(totals.lent) },
    { label: say('اللي استلفته', 'You borrowed'), value: formatAmount(totals.borrowed) },
    { label: say('اللي رجع ليك', 'Repaid to you'), value: formatAmount(totals.receivedBack) },
    { label: say('اللي سدّدته', 'You repaid'), value: formatAmount(totals.paidBack) },
    { label: say('الرصيد', 'Balance'), value: formatBalance(totals.balance) },
  ];
}
