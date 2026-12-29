import { describe, expect, it } from 'vitest';
import type { PriceFetcher } from '../src/modules/prices/price-source.js';
import { useTestApp } from './harness.js';

const working: PriceFetcher = {
  name: 'working',
  fetch: () =>
    Promise.resolve([{ kind: 'STOCK', symbol: 'COMI', price: 8_000n, asOf: new Date() }]),
};

const broken: PriceFetcher = {
  name: 'broken',
  fetch: () => Promise.reject(new Error('402')),
};

describe('price refresh job', () => {
  const app = useTestApp({}, { priceFetchers: [broken, working] });

  it('names the feed that failed and still records the others', async () => {
    const result = await app.container.priceUpdates.refresh();

    expect(result.failed).toEqual(['broken']);
    expect(result.received).toBe(1);
    expect(await app.db.priceQuote.count({ where: { symbol: 'COMI' } })).toBe(1);
  });
});
