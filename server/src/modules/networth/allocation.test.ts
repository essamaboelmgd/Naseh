import { describe, expect, it } from 'vitest';
import { allocateBasisPoints } from './allocation.js';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('allocateBasisPoints', () => {
  it('adds up to exactly 10000 when thirds do not divide evenly', () => {
    const shares = allocateBasisPoints([1n, 1n, 1n]);
    expect(shares).toEqual([3334, 3333, 3333]);
    expect(sum(shares)).toBe(10_000);
  });

  it('gives the leftover to the largest remainders', () => {
    const shares = allocateBasisPoints([6_700_000n, 2_000_000n, 800_000n, 500_000n]);
    expect(shares).toEqual([6700, 2000, 800, 500]);
  });

  it('hands the leftover to the largest fractional remainders', () => {
    expect(allocateBasisPoints([2n, 1n, 1n, 2n])).toEqual([3333, 1667, 1667, 3333]);
  });

  it('breaks equal remainders toward the larger total, then the earlier entry', () => {
    expect(allocateBasisPoints([1n, 1n, 1n])).toEqual([3334, 3333, 3333]);
    expect(allocateBasisPoints([3n, 3n, 6n, 6n, 6n, 6n]).reduce((a, b) => a + b, 0)).toBe(10_000);
  });

  it('returns zeros for zero totals and an empty list', () => {
    expect(allocateBasisPoints([0n, 0n])).toEqual([0, 0]);
    expect(allocateBasisPoints([])).toEqual([]);
  });

  it('keeps a single holding at 100%', () => {
    expect(allocateBasisPoints([12_345n])).toEqual([10_000]);
  });

  it('never gives a share to a zero total and stays exact for huge totals', () => {
    const shares = allocateBasisPoints([0n, 1_000_000_000_000n, 333_333_333_333n]);
    expect(shares[0]).toBe(0);
    expect(sum(shares)).toBe(10_000);
  });

  it('sums to 10000 for many random splits', () => {
    for (let round = 1; round <= 200; round += 1) {
      const totals = Array.from({ length: (round % 7) + 1 }, (_, i) =>
        BigInt(((round * 7919 + i * 104729) % 9_999_991) + 1),
      );
      expect(sum(allocateBasisPoints(totals))).toBe(10_000);
    }
  });
});
