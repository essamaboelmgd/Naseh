import { z } from 'zod';

/** Ten billion pounds, in piastres. Anything larger is a typo, not a transaction. */
export const MAX_AMOUNT = 1_000_000_000_000;

export const amountSchema = z.number().int().positive().max(MAX_AMOUNT);
export const signedAmountSchema = z.number().int().min(-MAX_AMOUNT).max(MAX_AMOUNT);
export const currencySchema = z.string().regex(/^[A-Z]{3}$/, 'Use a 3-letter currency code');

/** Sums stay far below 2^53, so a plain number is safe in JSON. */
export const toNumber = (value: bigint | null | undefined): number => Number(value ?? 0n);
