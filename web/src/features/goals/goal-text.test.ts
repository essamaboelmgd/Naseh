import { describe, expect, it } from 'vitest';
import { goalsLabel, monthsLeftLabel } from './goal-text';

describe('goalsLabel', () => {
  it('follows Arabic number rules', () => {
    expect(goalsLabel(1)).toBe('هدف واحد');
    expect(goalsLabel(2)).toBe('هدفين');
    expect(goalsLabel(3)).toBe('3 أهداف');
    expect(goalsLabel(10)).toBe('10 أهداف');
    expect(goalsLabel(11)).toBe('11 هدف');
  });
});

describe('monthsLeftLabel', () => {
  it('hides an unknown duration and pluralizes a known English month count', () => {
    expect(monthsLeftLabel(null, 'en')).toBeNull();
    expect(monthsLeftLabel(1, 'en')).toBe('1 month');
    expect(monthsLeftLabel(2, 'en')).toBe('2 months');
  });
});
