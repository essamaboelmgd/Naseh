import { describe, expect, it } from 'vitest';
import { createCryptoFeed, createGoldFeed, createStockFeed, goldPerGram } from './feeds.js';

const respond =
  (routes: Record<string, unknown>, status = 200): typeof fetch =>
  (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const key = Object.keys(routes).find((prefix) => url.startsWith(prefix));
    return Promise.resolve(new Response(JSON.stringify(key ? routes[key] : {}), { status }));
  };

const today = () => new Date().toISOString().slice(0, 10);
const LIVE_RATES = 'https://latest.currency-api.pages.dev';
const rates = (usd: Record<string, unknown>) => ({ date: today(), usd });

describe('price feeds', () => {
  it('converts the ounce price in dollars to piastres per gram', () => {
    expect(goldPerGram(3110.34768, 50)).toBe(500_000n);
  });

  it('quotes 24 karat gold from the world price and the dollar rate', async () => {
    const feed = createGoldFeed(
      respond({
        'https://api.gold-api.com': { price: 3110.34768 },
        [LIVE_RATES]: rates({ egp: 50 }),
      }),
    );
    const [quote] = await feed.fetch();
    expect(quote).toMatchObject({ kind: 'GOLD', symbol: '24', price: 500_000n });
  });

  it('prices the coins it knows from the dollar rates', async () => {
    const feed = createCryptoFeed(
      respond({ [LIVE_RATES]: rates({ egp: 50, btc: 0.00002, shib: 320_000, mystery: 3 }) }),
    );
    const quotes = await feed.fetch();
    expect(quotes.map((quote) => quote.symbol)).toEqual(['BTC', 'SHIB']);
    expect(quotes[0]).toMatchObject({ kind: 'CRYPTO', price: 250_000_000n });
    // A coin worth a fraction of a piastre keeps its price in thousandths, never zero.
    expect(quotes[1]).toMatchObject({ price: 1n, milliPrice: 16n });
  });

  it('dates coin prices by the day of the rates, so a second run changes nothing', async () => {
    const feed = createCryptoFeed(respond({ [LIVE_RATES]: rates({ egp: 50, btc: 0.00002 }) }));
    const [[first], [second]] = [await feed.fetch(), await feed.fetch()];
    expect(second?.asOf).toEqual(first?.asOf);
  });

  it('fails loudly when a feed answers with an error', async () => {
    const feed = createGoldFeed(respond({}, 503));
    await expect(feed.fetch()).rejects.toThrow(/503/);
  });

  it('rejects a malformed body instead of recording a bad price', async () => {
    const feed = createGoldFeed(
      respond({
        'https://api.gold-api.com': { price: -1 },
        [LIVE_RATES]: rates({ egp: 50 }),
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
