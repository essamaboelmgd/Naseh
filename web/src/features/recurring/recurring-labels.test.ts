import { describe, expect, it } from 'vitest';
import type { Recurring } from '@/lib/api/client';
import { dueGroupOf, dueLabel, groupRecurring, installmentText } from './recurring-labels';

describe('dueLabel', () => {
  it('words upcoming days', () => {
    expect(dueLabel(0)).toBe('النهارده');
    expect(dueLabel(1)).toBe('بكرة');
    expect(dueLabel(2)).toBe('بعد يومين');
    expect(dueLabel(3)).toBe('بعد 3 أيام');
    expect(dueLabel(15)).toBe('بعد 15 يوم');
  });

  it('words overdue days', () => {
    expect(dueLabel(-1)).toBe('متأخر يوم');
    expect(dueLabel(-2)).toBe('متأخر يومين');
    expect(dueLabel(-5)).toBe('متأخر 5 أيام');
  });
});

describe('grouping', () => {
  const item = (id: string, daysUntilDue: number, status: Recurring['status'] = 'UPCOMING') =>
    ({ id, daysUntilDue, status, nextDueDate: `2026-12-${10 + daysUntilDue + 10}` }) as Recurring;

  it('puts overdue first, then this week, then later, then finished', () => {
    expect(dueGroupOf(item('a', -1, 'OVERDUE'))).toBe('overdue');
    expect(dueGroupOf(item('b', 6))).toBe('week');
    expect(dueGroupOf(item('c', 7))).toBe('later');
    expect(dueGroupOf(item('d', 0, 'FINISHED'))).toBe('finished');
    const groups = groupRecurring([item('c', 20), item('b', 2), item('a', -3, 'OVERDUE')]);
    expect(groups.map((group) => group.key)).toEqual(['overdue', 'week', 'later']);
  });

  it('shows installment progress as "3 of 12"', () => {
    const installment = {
      paidCount: 3,
      remainingCount: 9,
      remainingAmount: 0,
      progressPercent: 25,
    };
    expect(installmentText(installment, 12)).toBe('3 من 12');
  });
});
