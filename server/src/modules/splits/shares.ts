const BASIS_POINTS = 10_000n;

export interface PricedItem {
  price: bigint;
  quantity: number;
  /** Positions of the participants who share the item, ascending. */
  assignees: readonly number[];
}

export const itemsSubtotal = (items: readonly PricedItem[]): bigint =>
  items.reduce((sum, item) => sum + item.price * BigInt(item.quantity), 0n);

/** 14.25 becomes 1425, or null when the percentage has more than two decimals. */
export function toBasisPoints(percent: number): number | null {
  const points = Math.round(percent * 100);
  return Math.abs(percent * 100 - points) < 1e-6 ? points : null;
}

const percentOf = (amount: bigint, basisPoints: number): bigint =>
  (amount * BigInt(basisPoints) + BASIS_POINTS / 2n) / BASIS_POINTS;

export function charges(subtotal: bigint, taxBasisPoints: number, serviceBasisPoints: number) {
  const tax = percentOf(subtotal, taxBasisPoints);
  const service = percentOf(subtotal, serviceBasisPoints);
  return { tax, service, total: subtotal + tax + service };
}

/** Splits `amount` into `count` parts that sum exactly; the first parts get the extra piastres. */
export function splitEvenly(amount: bigint, count: number): bigint[] {
  const parts = BigInt(count);
  const base = amount / parts;
  const extra = Number(amount % parts);
  return Array.from({ length: count }, (_, index) => base + (index < extra ? 1n : 0n));
}

/** Each participant's share of the subtotal, before tax and service. */
export function baseShares(
  participantCount: number,
  subtotal: bigint,
  items: readonly PricedItem[] | null,
): bigint[] {
  if (items === null) return splitEvenly(subtotal, participantCount);
  const shares = Array.from({ length: participantCount }, () => 0n);
  for (const item of items) {
    const parts = splitEvenly(item.price * BigInt(item.quantity), item.assignees.length);
    item.assignees.forEach((participant, index) => {
      shares[participant] = (shares[participant] ?? 0n) + (parts[index] ?? 0n);
    });
  }
  return shares;
}

/**
 * Spreads the total over the base shares in proportion, giving the piastres lost to
 * rounding to the largest remainders so the result adds up to the total exactly.
 */
export function proportionalShares(base: readonly bigint[], subtotal: bigint, total: bigint) {
  const exact = base.map((share) => ({
    whole: (total * share) / subtotal,
    rest: (total * share) % subtotal,
  }));
  let leftover = Number(total - exact.reduce((sum, entry) => sum + entry.whole, 0n));
  const shares = exact.map((entry) => entry.whole);
  const order = exact
    .map((entry, index) => ({ index, rest: entry.rest }))
    .sort((a, b) => (b.rest > a.rest ? 1 : b.rest < a.rest ? -1 : a.index - b.index));
  for (const { index } of order) {
    if (leftover <= 0) break;
    shares[index] = (shares[index] ?? 0n) + 1n;
    leftover -= 1;
  }
  return shares;
}
