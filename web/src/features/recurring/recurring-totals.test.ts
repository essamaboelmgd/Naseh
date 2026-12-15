import { describe, expect, it } from 'vitest';
import type { RecurringCalendar } from '@/lib/api/client';
import { paidNote, unpaidCountThisMonth } from './recurring-totals';

const entry = (currency: string) => ({ currency, amount: 100, date: '2026-12-20' });

describe('paid this month', () => {
  it('reads "4 من 7" once the calendar says how many are left', () => {
    expect(paidNote(4, 3)).toBe('4 من 7');
    expect(paidNote(0, 0)).toBe('0 من 0');
  });

  it('says only how many were paid until the calendar arrives', () => {
    expect(paidNote(4, undefined)).toBe('4 دفعات');
  });

  it('counts only pounds payments still to make', () => {
    expect(unpaidCountThisMonth(undefined)).toBeUndefined();
    const calendar = { items: [entry('EGP'), entry('USD'), entry('EGP')] } as RecurringCalendar;
    expect(unpaidCountThisMonth(calendar)).toBe(2);
  });
});
