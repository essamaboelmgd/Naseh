import type { PriceHistory } from '@/lib/api/client';

/** Positions recorded prices within the server's requested time range. */
export function priceHistory(history: PriceHistory | undefined) {
  if (!history) return { points: [], positions: [] };
  const start = Date.parse(history.from);
  const duration = Date.parse(history.to) - start;
  const points = history.points.map((point) => ({
    time: Date.parse(point.asOf),
    price: point.price,
  }));
  return {
    points,
    positions: points.map((point) => (duration > 0 ? (point.time - start) / duration : 1)),
  };
}
