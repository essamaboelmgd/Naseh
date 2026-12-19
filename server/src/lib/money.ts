import { z } from 'zod';
import { AppError } from './errors.js';

/** Ten billion pounds, in piastres. Anything larger is a typo, not a transaction. */
export const MAX_AMOUNT = 1_000_000_000_000;

export const amountSchema = z.number().int().positive().max(MAX_AMOUNT);
export const signedAmountSchema = z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT);
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code');

/** Refuse an amount that cannot be represented exactly by the JSON number contract. */
export function toNumber(value: bigint | null | undefined): number {
  const amount = Number(value ?? 0n);
  if (!Number.isSafeInteger(amount)) {
    throw new AppError('CONFLICT', 'Calculated amount exceeds the supported range', {
      reason: 'AMOUNT_OUT_OF_RANGE',
    });
  }
  return amount;
}

/** Add integer amounts without losing precision during intermediate calculations. */
export function sumMoney(values: readonly number[]): number {
  let total = 0n;
  for (const value of values) {
    if (!Number.isSafeInteger(value))
      throw new AppError('CONFLICT', 'Calculated amount exceeds the supported range', {
        reason: 'AMOUNT_OUT_OF_RANGE',
      });
    total += BigInt(value);
  }
  return toNumber(total);
}

const MAX_AMOUNT_BIG = BigInt(MAX_AMOUNT);

/** Integer division that rounds half away from zero. The denominator must be positive. */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError('The denominator must be positive');
  const magnitude = numerator < 0n ? -numerator : numerator;
  const quotient = (2n * magnitude + denominator) / (2n * denominator);
  return numerator < 0n ? -quotient : quotient;
}

/** A change as basis points of its baseline (550 is 5.50%); null without a positive baseline. */
export function ratioBp(part: bigint, baseline: bigint): number | null {
  if (baseline <= 0n) return null;
  return toNumber(divRound(part * 10_000n, baseline));
}

/** Keeps a computed amount inside what a JSON number carries exactly. */
export function clampAmount(value: bigint): bigint {
  if (value > MAX_AMOUNT_BIG) return MAX_AMOUNT_BIG;
  if (value < -MAX_AMOUNT_BIG) return -MAX_AMOUNT_BIG;
  return value;
}
