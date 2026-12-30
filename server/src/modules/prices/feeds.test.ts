import { describe, expect, it } from 'vitest';
import { createCryptoFeed, createGoldFeed, createStockFeed, goldPerGram } from './feeds.js';

const respond =
  (routes: Record<string, unknown>, status = 200): typeof fetch =>
  (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const key = Object.keys(routes).find((prefix) => url.startsWith(prefix));
    return Promise.resolve(new Response(JSON.stringify(key ? routes[key] : {}), { status }));
  };

describe('price feeds', () => {
  it('converts the ounce price in dollars to piastres per gram', () => {
    expect(goldPerGram(3110.34768, 50)).toBe(500_000n);
  });

  it('quotes 24 karat gold from the world price and the dollar rate', async () => {
    const feed = createGoldFeed(
      respond({
        'https://api.gold-api.com': { price: 3110.34768 },
        'https://open.er-api.com': { result: 'success', rates: { EGP: 50 } },
      }),
    );
    const [quote] = await feed.fetch();
    expect(quote).toMatchObject({ kind: 'GOLD', symbol: '24', price: 500_000n });
  });

  it('maps CoinGecko ids back to coin symbols and skips unknown ids', async () => {
    const feed = createCryptoFeed(
      respond({
        'https://api.coingecko.com': { bitcoin: { egp: 2_543_602.5 }, mystery: { egp: 1 } },
      }),
    );
    const quotes = await feed.fetch();
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toMatchObject({ kind: 'CRYPTO', symbol: 'BTC', price: 254_360_250n });
  });

  it('fails loudly when a feed answers with an error', async () => {
    const feed = createGoldFeed(respond({}, 503));
    await expect(feed.fetch()).rejects.toThrow(/503/);
  });

  it('rejects a malformed body instead of recording a bad price', async () => {
    const feed = createGoldFeed(
      respond({
        'https://api.gold-api.com': { price: -1 },
        'https://open.er-api.com': { result: 'success', rates: { EGP: 50 } },
      }),
    );
    await expect(feed.fetch()).rejects.toThrow();
  });

  it('records the closing price of every traded share, dated by the exchange', async () => {
    const urls: string[] = [];
    const feed = createStockFeed('test-key', (input) => {
      urls.push(input instanceof Request ? input.url : input.toString());
      return respond({
        'https://eodhd.com': [
          { code: 'COMI', date: '2026-12-28', close: 83.75, volume: 10 },
          { code: 'halted', date: '2026-12-28', close: 0 },
        ],
      })(input);
    });
    expect(await feed.fetch()).toEqual([
      {
        kind: 'STOCK',
        symbol: 'COMI',
        price: 8_375n,
        milliPrice: 8_375_000n,
        asOf: new Date('2026-12-28T12:30:00.000Z'),
      },
    ]);
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('/eod-bulk-last-day/EGX?');
  });

  it('keeps the stock feed key out of the error', async () => {
    const feed = createStockFeed('test-key', respond({}, 402));
    const failure = await feed.fetch().catch((error: unknown) => error);
    expect(String(failure)).toContain('402');
    expect(String(failure)).not.toContain('test-key');
  });
});
