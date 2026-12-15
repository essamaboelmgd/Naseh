import { divRound } from '../../lib/money.js';

export const KARATS = [24, 21, 18] as const;
export type Karat = (typeof KARATS)[number];

/** A gold pound is 8 grams of 21 karat gold. */
export const POUND_GRAMS = 8n;
export const POUND_KARAT = 21;

/**
 * Price per gram of one karat from the 24 karat base price: base x karat / 24, rounded to
 * the piastre. The Egyptian market quotes 21 karat at seven eighths of 24 karat.
 */
export const karatPrice = (base24: bigint, karat: number): bigint =>
  divRound(base24 * BigInt(karat), 24n);

/** The pound's gold content at the base price: 8 g x 21/24 = 7 g of 24 karat, exactly. */
export const poundPrice = (base24: bigint): bigint =>
  (base24 * POUND_GRAMS * BigInt(POUND_KARAT)) / 24n;
