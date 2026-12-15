export interface StatRow {
  type: string;
  amount: bigint;
  fee: bigint;
}

/** What a row adds to spending and income. Refunds lower spending; fees count as spending. */
export function statContribution(row: StatRow) {
  switch (row.type) {
    case 'EXPENSE':
      return { spending: row.amount, income: 0n };
    case 'REFUND':
      return { spending: -row.amount, income: 0n };
    case 'TRANSFER':
      return { spending: row.fee, income: 0n };
    case 'INCOME':
      return { spending: 0n, income: row.amount };
    default:
      return { spending: 0n, income: 0n };
  }
}

export const STAT_TYPES = ['EXPENSE', 'REFUND', 'TRANSFER', 'INCOME'] as const;
