import { describe, expect, it } from 'vitest';
import { goalsLabel } from './goal-text';

describe('goalsLabel', () => {
  it('follows Arabic number rules', () => {
    expect(goalsLabel(1)).toBe('هدف واحد');
    expect(goalsLabel(2)).toBe('هدفين');
    expect(goalsLabel(3)).toBe('3 أهداف');
    expect(goalsLabel(10)).toBe('10 أهداف');
    expect(goalsLabel(11)).toBe('11 هدف');
  });
});
