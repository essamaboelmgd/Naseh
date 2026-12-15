import { describe, expect, it } from 'vitest';
import type { PersonStatement } from '@/lib/api/client';
import { balanceEffect, formatBalance, statementRows, statementTotals } from './statement';

type Block = PersonStatement['currencies'][number];

const entry = (
  kind: 'DEBT' | 'PAYMENT',
  direction: 'LENT' | 'BORROWED',
  amount: number,
  runningBalance: number,
): Block['entries'][number] => ({
  date: '2026-12-01T10:00:00Z',
  kind,
  direction,
  title: 'سلفة',
  amount,
  currency: 'EGP',
  runningBalance,
});

const block: Block = {
  currency: 'EGP',
  entries: [
    entry('DEBT', 'LENT', 50_000, 50_000),
    entry('PAYMENT', 'LENT', 20_000, 30_000),
    entry('DEBT', 'BORROWED', 40_000, -10_000),
    entry('PAYMENT', 'BORROWED', 10_000, 0),
  ],
  totals: { lent: 50_000, borrowed: 40_000, receivedBack: 20_000, paidBack: 10_000, balance: 0 },
};

describe('person statement', () => {
  it('moves the balance up for lending and down for being paid back', () => {
    expect(balanceEffect(entry('DEBT', 'LENT', 100, 0))).toBe(100);
    expect(balanceEffect(entry('PAYMENT', 'LENT', 100, 0))).toBe(-100);
    expect(balanceEffect(entry('DEBT', 'BORROWED', 100, 0))).toBe(-100);
    expect(balanceEffect(entry('PAYMENT', 'BORROWED', 100, 0))).toBe(100);
  });

  it('puts each entry in the debit or the credit column and agrees with the running balance', () => {
    const rows = statementRows(block);
    expect(rows.map((row) => [row.debit !== '', row.credit !== ''])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [true, false],
    ]);
    expect(rows[1]?.description).toBe('سداد · سلفة');
    const replayed = block.entries.reduce((sum, item) => sum + balanceEffect(item), 0);
    expect(replayed).toBe(block.totals.balance);
    expect(rows.map((row) => row.balanceValue)).toEqual([50_000, 30_000, -10_000, 0]);
  });

  it('says who owes whom in the balance', () => {
    expect(formatBalance(0)).toBe('متساوي');
    expect(formatBalance(30_000)).toMatch(/عليه$/);
    expect(formatBalance(-30_000)).toMatch(/له$/);
  });

  it('lists the totals in a fixed order', () => {
    expect(statementTotals(block).map((item) => item.label)).toEqual([
      'اللي سلّفته',
      'اللي استلفته',
      'اللي رجع ليك',
      'اللي سدّدته',
      'الرصيد',
    ]);
  });
});
