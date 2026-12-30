import { describe, expect, it } from 'vitest';
import { fromLocalInput, piastresOf, poundsText, toLocalInput, wholeNumber } from './form-values';

describe('admin form values', () => {
  it('keeps the same instant when a date is opened and saved untouched', () => {
    const iso = '2027-01-15T18:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(fromLocalInput(toLocalInput(null))).toBeNull();
  });

  it('accepts zero pounds and refuses what is not an amount', () => {
    expect(piastresOf('0')).toBe(0);
    expect(piastresOf('79.50')).toBe(7950);
    expect(piastresOf('')).toBeNull();
    expect(piastresOf('abc')).toBeNull();
    expect(piastresOf(poundsText(0))).toBe(0);
  });

  it('refuses days outside the limits', () => {
    expect(wholeNumber('30', 1, 3660)).toBe(30);
    expect(wholeNumber('0', 1, 3660)).toBeNull();
    expect(wholeNumber('1.5', 1, 3660)).toBeNull();
    expect(wholeNumber('', 0, 10)).toBeNull();
  });
});
