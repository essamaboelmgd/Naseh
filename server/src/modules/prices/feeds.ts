import { z } from 'zod';
import { parseDateKey } from '../../lib/period.js';
import { dollarRates } from './dollar-rates.js';
import { egxClose } from './egx-feed.js';
import type { PriceFetcher, QuoteInput } from './price-source.js';
import { GOLD_BASE_SYMBOL } from './market.js';

type Fetch = typeof fetch;

const TIMEOUT_MS = 10_000;
const GRAMS_PER_TROY_OUNCE = 31.1034768;

const GOLD_URL = 'https://api.gold-api.com/price/XAU';
const EGX_BULK_URL = 'https://eodhd.com/api/eod-bulk-last-day/EGX';

/** Coins the app quotes. */
export const COINS = [
  'BTC',
  'ETH',
  'USDT',
  'USDC',
  'BNB',
  'SOL',
  'XRP',
  'ADA',
  'DOGE',
  'TRX',
  'LTC',
  'DOT',
  'AVAX',
  'LINK',
  'SHIB',
] as const;

const goldSchema = z.object({ price: z.number().positive() });

const closesSchema = z.array(
  z.object({ code: z.string().min(1), date: z.iso.date(), close: z.number().nonnegative() }),
);

const toPiastres = (pounds: number): bigint => BigInt(Math.round(pounds * 100));

async function getJson(fetcher: Fetch, url: string): Promise<unknown> {
  const response = await fetcher(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // The query may carry an API key, so only the address reaches the log.
  if (!response.ok) throw new Error(`${url.split('?')[0]} answered ${response.status}`);
  return response.json();
}

/** Piastres per gram of 24 karat: the world ounce price in dollars at today's dollar rate. */
export function goldPerGram(ounceUsd: number, usdEgp: number): bigint {
  return toPiastres((ounceUsd / GRAMS_PER_TROY_OUNCE) * usdEgp);
}

export function createGoldFeed(fetcher: Fetch = fetch): PriceFetcher {
  return {
    name: 'gold-feed',
    async fetch(): Promise<QuoteInput[]> {
      const [gold, rates] = await Promise.all([
        getJson(fetcher, GOLD_URL).then((body) => goldSchema.parse(body)),
        dollarRates(fetcher),
      ]);
      return [
        {
          kind: 'GOLD',
          symbol: GOLD_BASE_SYMBOL,
          price: goldPerGram(gold.price, rates.egp),
          asOf: new Date(),
        },
      ];
    },
  };
}

/** Coin prices of the day. The date of the rates is the time of the quote. */
export function createCryptoFeed(fetcher: Fetch = fetch): PriceFetcher {
  return {
    name: 'crypto-feed',
    async fetch(): Promise<QuoteInput[]> {
      const rates = await dollarRates(fetcher);
      const quotes = COINS.flatMap((symbol) => {
        const perDollar = rates.perDollar(symbol.toLowerCase());
        if (perDollar === null) return [];
        const pounds = rates.egp / perDollar;
        return [
          {
            kind: 'CRYPTO' as const,
            symbol,
            price: BigInt(Math.max(1, Math.round(pounds * 100))),
            milliPrice: BigInt(Math.max(1, Math.round(pounds * 100_000))),
            asOf: rates.day,
          },
        ];
      });
      if (quotes.length === 0) throw new Error('the rates list no coins');
      return quotes;
    },
  };
}

/** The licensed source of closing prices; used instead of the public one once there is a key. */
export function createStockFeed(apiKey: string, fetcher: Fetch = fetch): PriceFetcher {
  return {
    name: 'stock-feed',
    async fetch(): Promise<QuoteInput[]> {
      const query = new URLSearchParams({ api_token: apiKey, fmt: 'json' });
      const closes = closesSchema.parse(
        await getJson(fetcher, `${EGX_BULK_URL}?${query.toString()}`),
      );
      return closes
        .filter((row) => row.close > 0)
        .map((row) => ({
          kind: 'STOCK' as const,
          symbol: row.code.toUpperCase(),
          price: toPiastres(row.close),
          milliPrice: BigInt(Math.round(row.close * 100_000)),
          asOf: egxClose(parseDateKey(row.date)),
        }));
    },
  };
}

export const liveFeeds = (fetcher: Fetch = fetch): PriceFetcher[] => [
  createGoldFeed(fetcher),
  createCryptoFeed(fetcher),
];
