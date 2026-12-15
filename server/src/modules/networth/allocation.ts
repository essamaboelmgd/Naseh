export const BASIS_POINTS = 10_000n;

/**
 * Splits 100% across the totals in basis points with the largest-remainder method, so the
 * shares always add up to exactly 10000 (when at least one total is positive). The leftover
 * units go to the largest fractional remainders; ties go to the larger total, then the
 * earlier entry.
 */
export function allocateBasisPoints(totals: readonly bigint[]): number[] {
  const sum = totals.reduce((acc, total) => acc + total, 0n);
  if (sum <= 0n) return totals.map(() => 0);

  const parts = totals.map((total, index) => {
    const scaled = total * BASIS_POINTS;
    return { index, total, floor: scaled / sum, remainder: scaled % sum };
  });
  let leftover = Number(BASIS_POINTS - parts.reduce((acc, part) => acc + part.floor, 0n));

  const byRemainder = [...parts].sort((a, b) => {
    if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1;
    if (a.total !== b.total) return a.total > b.total ? -1 : 1;
    return a.index - b.index;
  });
  const shares = parts.map((part) => part.floor);
  for (const part of byRemainder) {
    if (leftover === 0) break;
    shares[part.index] = (shares[part.index] ?? 0n) + 1n;
    leftover -= 1;
  }
  return shares.map(Number);
}
