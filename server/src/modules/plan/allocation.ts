import { z } from 'zod';
import { toNumber } from '../../lib/money.js';

export const BUCKETS = ['essentials', 'wants', 'savings', 'investments', 'debts'] as const;
export type BucketName = (typeof BUCKETS)[number];
export type Allocation = Record<BucketName, number>;

export const INVESTMENT_KINDS = [
  'GOLD',
  'FUND',
  'CERTIFICATE',
  'STOCK',
  'YIELD_PRODUCT',
  'REAL_ESTATE',
  'CRYPTO',
  'OTHER',
] as const;
export type InvestmentKind = (typeof INVESTMENT_KINDS)[number];

export interface InvestmentShare {
  kind: InvestmentKind;
  percent: number;
}

const PERCENT_TOTAL = 100;

const percentage = z.number().int().min(0).max(PERCENT_TOTAL);

export const investmentSplitSchema = z
  .array(z.strictObject({ kind: z.enum(INVESTMENT_KINDS), percent: percentage }))
  .min(1)
  .max(INVESTMENT_KINDS.length)
  .refine(
    (shares) => new Set(shares.map((share) => share.kind)).size === shares.length,
    'Each investment kind can appear once',
  )
  .refine(
    (shares) => shares.reduce((sum, share) => sum + share.percent, 0) === PERCENT_TOTAL,
    'Investment split must add up to 100',
  );

/** A stored split, or null when the column holds something that no longer validates. */
export function readInvestmentSplit(value: unknown): InvestmentShare[] | null {
  const parsed = investmentSplitSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/**
 * Shares a whole amount of piastres by percentages that add up to 100. Each share is
 * rounded down and the piastres left over go to the largest remainders, so the shares
 * always add up to the amount exactly.
 */
export function shareOut<K extends string>(
  amount: number,
  percents: ReadonlyArray<readonly [K, number]>,
): Map<K, number> {
  const total = BigInt(amount);
  const parts = percents.map(([key, percent]) => ({
    key,
    numerator: total * BigInt(percent),
  }));
  const shares = new Map(parts.map(({ key, numerator }) => [key, numerator / 100n]));
  const leftover = total - [...shares.values()].reduce((sum, value) => sum + value, 0n);
  const byRemainder = [...parts].sort((a, b) =>
    Number((b.numerator % 100n) - (a.numerator % 100n)),
  );
  for (const { key } of byRemainder.slice(0, Number(leftover)))
    shares.set(key, (shares.get(key) ?? 0n) + 1n);
  return new Map([...shares].map(([key, value]) => [key, toNumber(value)]));
}

export function bucketAmounts(income: number, allocation: Allocation): Allocation {
  const shares = shareOut(
    Math.max(0, income),
    BUCKETS.map((key) => [key, allocation[key]] as const),
  );
  return Object.fromEntries(BUCKETS.map((key) => [key, shares.get(key) ?? 0])) as Allocation;
}

export function investmentAmounts(planned: number, split: InvestmentShare[] | null) {
  if (!split) return [];
  const shares = shareOut(
    Math.max(0, planned),
    split.map((share) => [share.kind, share.percent] as const),
  );
  return split.map((share) => ({ ...share, amount: shares.get(share.kind) ?? 0 }));
}

/**
 * Money set aside for investing: the investments bucket when the split has one,
 * otherwise the chosen percentage of the savings bucket.
 */
export function investmentPlan(
  amounts: Allocation,
  percentOfSavings: number,
  split: InvestmentShare[] | null,
) {
  const fromBucket = amounts.investments > 0;
  const fromSavings = fromBucket
    ? 0
    : toNumber((BigInt(amounts.savings) * BigInt(percentOfSavings)) / 100n);
  const planned = fromBucket ? amounts.investments : fromSavings;
  return {
    source: fromBucket ? ('INVESTMENTS_BUCKET' as const) : ('SAVINGS_SHARE' as const),
    percentOfSavings,
    planned,
    remainingSavings: amounts.savings - fromSavings,
    split: investmentAmounts(planned, split),
  };
}
