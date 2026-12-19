import { describe, expect, it } from 'vitest';
import { clampAmount, divRound, MAX_AMOUNT, ratioBp, sumMoney } from './money.js';

describe('sumMoney', () => {
  it('uses exact intermediate sums and rejects unsafe results', () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(sumMoney([max, 2, -2])).toBe(max);
    expect(() => sumMoney([max, 1])).toThrow();
    expect(() => sumMoney([1.5])).toThrow();
  });
});

describe('divRound', () => {
  it('rounds half away from zero', () => {
    expect(divRound(5n, 2n)).toBe(3n);
    expect(divRound(-5n, 2n)).toBe(-3n);
    expect(divRound(4n, 3n)).toBe(1n);
    expect(divRound(5n, 3n)).toBe(2n);
    expect(divRound(0n, 7n)).toBe(0n);
  });

  it('rejects a zero denominator', () => {
    expect(() => divRound(1n, 0n)).toThrow(RangeError);
  });
});

describe('ratioBp', () => {
  it('expresses a change as basis points of the baseline', () => {
    expect(ratioBp(785_000n, 6_795_000n)).toBe(1155);
    expect(ratioBp(-1n, 3n)).toBe(-3333);
  });

  it('has no ratio without a positive baseline', () => {
    expect(ratioBp(10n, 0n)).toBeNull();
    expect(ratioBp(10n, -5n)).toBeNull();
  });
});

describe('clampAmount', () => {
  it('keeps amounts a JSON number can carry', () => {
    expect(clampAmount(BigInt(MAX_AMOUNT) * 5n)).toBe(BigInt(MAX_AMOUNT));
    expect(clampAmount(-BigInt(MAX_AMOUNT) * 5n)).toBe(-BigInt(MAX_AMOUNT));
    expect(clampAmount(42n)).toBe(42n);
  });
});
