import { toNumber } from '../../lib/money.js';

export type DebtDirection = 'LENT' | 'BORROWED';

export interface LedgerDebt {
  direction: DebtDirection;
  amount: bigint;
  currency: string;
  payments: { amount: bigint }[];
}

export const paidOf = (debt: Pick<LedgerDebt, 'payments'>): bigint =>
  debt.payments.reduce((sum, payment) => sum + payment.amount, 0n);

export const remainingOf = (debt: Pick<LedgerDebt, 'amount' | 'payments'>): bigint => {
  const left = debt.amount - paidOf(debt);
  return left > 0n ? left : 0n;
};

interface Outstanding {
  lent: bigint;
  borrowed: bigint;
}

/** What is still owed in each direction, per currency. */
export function outstandingByCurrency(debts: readonly LedgerDebt[]): Map<string, Outstanding> {
  const totals = new Map<string, Outstanding>();
  for (const debt of debts) {
    const entry = totals.get(debt.currency) ?? { lent: 0n, borrowed: 0n };
    if (debt.direction === 'LENT') entry.lent += remainingOf(debt);
    else entry.borrowed += remainingOf(debt);
    totals.set(debt.currency, entry);
  }
  return totals;
}

const present = (entry: Outstanding) => ({
  lent: toNumber(entry.lent),
  borrowed: toNumber(entry.borrowed),
  net: toNumber(entry.lent - entry.borrowed),
});

/** Main-currency totals plus one entry for every other currency that still has a balance. */
export function presentBalance(debts: readonly LedgerDebt[], mainCurrency: string) {
  const totals = outstandingByCurrency(debts);
  const main = totals.get(mainCurrency) ?? { lent: 0n, borrowed: 0n };
  return {
    currency: mainCurrency,
    ...present(main),
    otherCurrencies: [...totals]
      .filter(([currency, entry]) => currency !== mainCurrency && (entry.lent || entry.borrowed))
      .map(([currency, entry]) => ({ currency, ...present(entry) })),
  };
}
