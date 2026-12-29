import { describe, expect, it } from 'vitest';
import { reviewAmount } from './review-amount';

describe('daily review amount direction', () => {
  it('signs expenses and refunds while keeping transfers neutral', () => {
    expect(reviewAmount({ type: 'EXPENSE', amount: 500 })).toBe(-500);
    expect(reviewAmount({ type: 'REFUND', amount: 500 })).toBe(500);
    expect(reviewAmount({ type: 'INCOME', amount: 500 })).toBe(500);
    expect(reviewAmount({ type: 'TRANSFER', amount: 500 })).toBe(500);
  });
});
