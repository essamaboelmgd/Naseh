import { z } from 'zod';

/** Quantities are stored as integers scaled by 10^8: 0.0042 BTC is 420000. */
export const QUANTITY_SCALE = 100_000_000n;
const MAX_QUANTITY_UNITS = 1_000_000_000n;

/** How many decimals each unit can carry. */
export const QUANTITY_DECIMALS = { GRAM: 3, POUND: 2, SHARE: 0, COIN: 8 } as const;
export type QuantityUnit = keyof typeof QUANTITY_DECIMALS;

const DECIMAL = /^(\d{1,10})(?:\.(\d{1,8}))?$/;

/** Parses "0.0042" into scaled units; null when malformed, too precise, zero or too large. */
export function parseQuantity(text: string, maxDecimals: number): bigint | null {
  const match = DECIMAL.exec(text.trim());
  if (!match) return null;
  const [, whole = '0', fraction = ''] = match;
  if (fraction.length > maxDecimals) return null;
  const scaled = BigInt(whole) * QUANTITY_SCALE + BigInt(fraction.padEnd(8, '0'));
  if (scaled <= 0n || scaled > MAX_QUANTITY_UNITS * QUANTITY_SCALE) return null;
  return scaled;
}

/** Scaled units back to a decimal string without trailing zeros. */
export function formatQuantity(scaled: bigint): string {
  const whole = scaled / QUANTITY_SCALE;
  const fraction = (scaled % QUANTITY_SCALE).toString().padStart(8, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

export const quantitySchema = z
  .string()
  .trim()
  .regex(DECIMAL, 'Use a plain decimal number such as 12.5')
  .describe('Decimal string; grams up to 3 decimals, pounds 2, shares whole, coins 8');
