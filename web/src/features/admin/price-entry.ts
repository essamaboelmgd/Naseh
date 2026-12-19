import type { PriceQuoteInput } from '@/lib/api/client';
import { parsePounds } from '@/lib/format';

export type EntryKind = 'GOLD' | 'STOCK' | 'CRYPTO';

export function priceEntry(
  kind: EntryKind,
  rawSymbol: string,
  rawPrice: string,
  rawName: string,
): PriceQuoteInput | null {
  const symbol = rawSymbol.trim().toUpperCase();
  const price = parsePounds(rawPrice);
  if (price === null || !Number.isSafeInteger(price) || price > 100_000_000_000) return null;
  if (kind === 'GOLD') {
    return symbol === '24' || symbol === 'POUND' ? { kind, symbol, price } : null;
  }
  const pattern = kind === 'STOCK' ? /^[A-Z0-9.]{1,12}$/ : /^[A-Z0-9]{2,10}$/;
  const name = rawName.trim();
  if (!pattern.test(symbol) || name.length > 60) return null;
  return { kind, symbol, price, ...(name ? { name } : {}) };
}
