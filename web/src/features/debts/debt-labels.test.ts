import { describe, expect, it } from 'vitest';
import type { Debt } from '@/lib/api/client';
import {
  debtDueLabel,
  debtMovementTitle,
  defaultDebtTitle,
  groupByPerson,
  paidPercent,
} from './debt-labels';

const debt = (overrides: Partial<Debt>): Debt => ({
  id: 'd',
  person: { id: 'p1', name: 'منى' },
  direction: 'LENT',
  amount: 50_000,
  currency: 'EGP',
  title: 'سلفة',
  note: null,
  occurredAt: '2026-12-01T10:00:00Z',
  dueAt: null,
  account: null,
  transactionId: null,
  groupName: null,
  includeInNetWorth: true,
  paid: 0,
  remaining: 50_000,
  status: 'OPEN',
  daysUntilDue: null,
  createdAt: '2026-12-01T10:00:00Z',
  ...overrides,
});

describe('debt labels', () => {
  it('words the due date from the days left', () => {
    expect(debtDueLabel({ status: 'OPEN', daysUntilDue: null })).toBe('من غير ميعاد');
    expect(debtDueLabel({ status: 'OPEN', daysUntilDue: 0 })).toBe('ميعاده النهارده');
    expect(debtDueLabel({ status: 'OPEN', daysUntilDue: 3 })).toBe('بعد 3 أيام');
    expect(debtDueLabel({ status: 'OVERDUE', daysUntilDue: -2 })).toBe('متأخر يومين');
    expect(debtDueLabel({ status: 'SETTLED', daysUntilDue: -2 })).toBe('اتسدد');
  });

  it('rounds progress and caps it at a hundred', () => {
    expect(paidPercent({ paid: 20_000, amount: 50_000 })).toBe(40);
    expect(paidPercent({ paid: 60_000, amount: 50_000 })).toBe(100);
    expect(paidPercent({ paid: 0, amount: 0 })).toBe(0);
  });

  it('titles a debt and its money movements from the right side', () => {
    expect(defaultDebtTitle('LENT', ' منى ')).toBe('سلفة لـمنى');
    expect(defaultDebtTitle('BORROWED', 'أحمد')).toBe('سلفة من أحمد');
    expect(debtMovementTitle('DEBT_OUT', { personName: 'منى', direction: 'LENT' })).toBe(
      'سلفة لـمنى',
    );
    expect(debtMovementTitle('DEBT_IN', { personName: 'منى', direction: 'LENT' })).toBe(
      'سداد من منى',
    );
    expect(debtMovementTitle('DEBT_IN', { personName: 'أحمد', direction: 'BORROWED' })).toBe(
      'سلفة من أحمد',
    );
    expect(debtMovementTitle('DEBT_OUT', { personName: 'أحمد', direction: 'BORROWED' })).toBe(
      'سداد لـأحمد',
    );
  });

  it('groups by person with the biggest balance first and nets both directions', () => {
    const groups = groupByPerson([
      debt({ id: '1', remaining: 10_000 }),
      debt({ id: '2', person: { id: 'p2', name: 'أحمد' }, remaining: 90_000 }),
      debt({ id: '3', direction: 'BORROWED', remaining: 4_000, status: 'OVERDUE' }),
      debt({ id: '4', currency: 'USD', remaining: 500 }),
    ]);
    expect(groups.map((group) => group.person.name)).toEqual(['أحمد', 'منى']);
    const mona = groups[1];
    expect(mona?.debts).toHaveLength(3);
    expect(mona?.overdue).toBe(true);
    expect(mona?.totals).toEqual([
      { currency: 'EGP', lent: 10_000, borrowed: 4_000, net: 6_000 },
      { currency: 'USD', lent: 500, borrowed: 0, net: 500 },
    ]);
  });
});
