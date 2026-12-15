/**
 * Preview of the shares, for display only. It mirrors the server's rounding so the numbers on
 * screen match what is saved, but the server stays the source of truth.
 */

const BASIS_POINTS = 10_000n;

export interface PricedItem {
  price: number;
  quantity: number;
  /** Positions of the participants who share the item. */
  assignees: readonly number[];
}

export const toBasisPoints = (percent: number) => Math.round(percent * 100);

const percentOf = (amount: bigint, basisPoints: number) =>
  (amount * BigInt(basisPoints) + BASIS_POINTS / 2n) / BASIS_POINTS;

function splitEvenly(amount: bigint, count: number): bigint[] {
  const parts = BigInt(count);
  const extra = Number(amount % parts);
  return Array.from({ length: count }, (_, index) => amount / parts + (index < extra ? 1n : 0n));
}

function proportional(base: readonly bigint[], subtotal: bigint, total: bigint) {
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

export interface SplitPreview {
  subtotal: number;
  tax: number;
  service: number;
  total: number;
  shares: number[];
}

interface PreviewInput {
  participantCount: number;
  /** For an equal split: the bill before tax and service. Ignored when items are given. */
  subtotal: number;
  items: readonly PricedItem[] | null;
  taxPercent: number;
  servicePercent: number;
}

export function previewSplit(input: PreviewInput): SplitPreview {
  const { participantCount } = input;
  const items = input.items?.filter((item) => item.assignees.length > 0) ?? null;
  const subtotal = items
    ? items.reduce((sum, item) => sum + BigInt(item.price) * BigInt(item.quantity), 0n)
    : BigInt(input.subtotal);
  const tax = percentOf(subtotal, toBasisPoints(input.taxPercent));
  const service = percentOf(subtotal, toBasisPoints(input.servicePercent));
  const total = subtotal + tax + service;

  let shares: bigint[];
  if (participantCount === 0) shares = [];
  else if (items === null) shares = splitEvenly(total, participantCount);
  else {
    const base = Array.from({ length: participantCount }, () => 0n);
    for (const item of items) {
      const parts = splitEvenly(BigInt(item.price) * BigInt(item.quantity), item.assignees.length);
      item.assignees.forEach((participant, index) => {
        base[participant] = (base[participant] ?? 0n) + (parts[index] ?? 0n);
      });
    }
    shares = subtotal === 0n ? base : proportional(base, subtotal, total);
  }
  return {
    subtotal: Number(subtotal),
    tax: Number(tax),
    service: Number(service),
    total: Number(total),
    shares: shares.map(Number),
  };
}
