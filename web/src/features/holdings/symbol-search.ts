import type { PricePoint } from '@/lib/api/client';
import { foldText } from '@/lib/fold-text';

type Listed = Pick<PricePoint, 'symbol' | 'name'>;

function rank(item: Listed, query: string): number {
  const symbol = foldText(item.symbol);
  const name = foldText(item.name ?? '');
  if (symbol === query) return 0;
  if (symbol.startsWith(query)) return 1;
  if (name.startsWith(query)) return 2;
  if (name.includes(query)) return 3;
  return symbol.includes(query) ? 4 : -1;
}

/** The closest instruments to what was typed, by symbol or by name. */
export function searchSymbols<T extends Listed>(
  items: readonly T[],
  typed: string,
  limit = items.length,
): T[] {
  const query = foldText(typed);
  if (!query) return items.slice(0, limit);
  return items
    .map((item) => ({ item, score: rank(item, query) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => a.score - b.score || a.item.symbol.localeCompare(b.item.symbol))
    .slice(0, limit)
    .map(({ item }) => item);
}
