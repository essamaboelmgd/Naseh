import { describe, expect, it } from 'vitest';
import { priceHistory } from './price-history';

describe('price history', () => {
  it('positions recorded quotes within the requested interval', () => {
    const result = priceHistory({
      kind: 'STOCK',
      symbol: 'COMI',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-03T00:00:00Z',
      truncated: false,
      points: [{ asOf: '2026-12-02T00:00:00Z', price: 8400, source: 'manual' }],
    });
    expect(result.points[0]?.price).toBe(8400);
    expect(result.positions).toEqual([0.5]);
  });

  it('leaves missing history empty', () => {
    expect(priceHistory(undefined)).toEqual({ points: [], positions: [] });
  });
});
