import { describe, expect, it } from 'vitest';
import { baseShares, charges, proportionalShares, splitEvenly, toBasisPoints } from './shares.js';

const total = (values: bigint[]) => values.reduce((sum, value) => sum + value, 0n);

describe('shares', () => {
  it('splits evenly with the extra piastres going to the first parts', () => {
    expect(splitEvenly(10n, 3)).toEqual([4n, 3n, 3n]);
    expect(splitEvenly(9n, 3)).toEqual([3n, 3n, 3n]);
  });

  it('reads percentages as basis points and refuses a third decimal', () => {
    expect(toBasisPoints(14)).toBe(1400);
    expect(toBasisPoints(12.5)).toBe(1250);
    expect(toBasisPoints(0.07)).toBe(7);
    expect(toBasisPoints(1.234)).toBeNull();
  });

  it('adds tax and service to the subtotal, rounding half up', () => {
    expect(charges(100_000n, 1400, 1200)).toEqual({
      tax: 14_000n,
      service: 12_000n,
      total: 126_000n,
    });
    expect(charges(1_001n, 1400, 0).tax).toBe(140n);
  });

  it('shares items equally between assignees', () => {
    const shares = baseShares(3, 10_001n, [
      { price: 5_001n, quantity: 1, assignees: [0, 1] },
      { price: 2_500n, quantity: 2, assignees: [2] },
    ]);
    expect(shares).toEqual([2_501n, 2_500n, 5_000n]);
    expect(total(shares)).toBe(10_001n);
  });

  it('keeps proportional shares summing to the total whatever the rounding', () => {
    for (const [base, subtotal, grand] of [
      [[333n, 333n, 334n], 1_000n, 1_261n],
      [[1n, 1n, 1n, 1n, 1n, 1n, 1n], 7n, 10n],
      [[9_999n, 1n], 10_000n, 12_345n],
    ] as const) {
      const shares = proportionalShares(base, subtotal, grand);
      expect(total(shares)).toBe(grand);
      expect(shares.every((share) => share >= 0n)).toBe(true);
    }
  });
});
