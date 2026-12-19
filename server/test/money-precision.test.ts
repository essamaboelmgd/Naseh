import { describe, expect, it } from 'vitest';
import { toNumber } from '../src/lib/money.js';

describe('money JSON precision', () => {
  it('rejects values that cannot be represented as exact integers', () => {
    expect(toNumber(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
    expect(toNumber(-12345n)).toBe(-12345);
    expect(() => toNumber(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(
      'Calculated amount exceeds the supported range',
    );
    expect(() => toNumber(-BigInt(Number.MAX_SAFE_INTEGER) - 1n)).toThrow();
  });
});
