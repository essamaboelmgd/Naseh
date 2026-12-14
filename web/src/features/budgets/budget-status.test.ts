import { describe, expect, it } from 'vitest';
import { daysLeftLabel } from './budget-status';

describe('daysLeftLabel', () => {
  it('uses the right Arabic number form', () => {
    expect(daysLeftLabel(1)).toBe('آخر يوم');
    expect(daysLeftLabel(2)).toBe('فاضل يومين');
    expect(daysLeftLabel(5)).toBe('فاضل ٥ أيام');
    expect(daysLeftLabel(12)).toBe('فاضل ١٢ يوم');
  });
});
