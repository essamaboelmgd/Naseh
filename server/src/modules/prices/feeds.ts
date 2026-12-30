import { z } from 'zod';
import { parseDateKey } from '../../lib/period.js';
import { egxClose } from './egx-feed.js';
import type { PriceFetcher, QuoteInput } from './price-source.js';
import { GOLD_BASE_SYMBOL } from './market.js';

type Fetch = typeof fetch;

const TIMEOUT_MS = 10_000;
const GRAMS_PER_TROY_OUNCE = 31.1034768;

const GOLD_URL = 'https://api.gold-api.com/price/XAU';
const USD_RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const EGX_BULK_URL = 'https://eodhd.com/api/eod-bulk-last-day/EGX';
const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price';

/** Coin symbols the app quotes, mapped to CoinGecko ids. */
export const COINS: Readonly<Record<string, string>> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  USDT: 'tether',
  USDC: 'usd-coin',
  BNB: 'binancecoin',
  SOL: 'solana',
  XRP: 'ripple',
  ADA: 'cardano',
  DOGE: 'dogecoin',
  TRX: 'tron',
  TON: 'the-open-network',
  LTC: 'litecoin',
  DOT: 'polkadot',
  AVAX: 'avalanche-2',
  LINK: 'chainlink',
  SHIB: 'shiba-inu',
};

const goldSchema = z.object({ price: z.number().positive() });
const ratesSchema = z.object({
  result: z.literal('success'),
  rates: z.object({ EGP: z.number().positive() }),
});
const coinsSchema = z.record(z.string(), z.object({ egp: z.number().positive() }));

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
        getJson(fetcher, USD_RATES_URL).then((body) => ratesSchema.parse(body)),
      ]);
      return [
        {
          kind: 'GOLD',
          symbol: GOLD_BASE_SYMBOL,
          price: goldPerGram(gold.price, rates.rates.EGP),
          asOf: new Date(),
        },
      ];
    },
  };
}

export function createCryptoFeed(fetcher: Fetch = fetch): PriceFetcher {
  const symbolById = new Map(Object.entries(COINS).map(([symbol, id]) => [id, symbol]));
  return {
    name: 'crypto-feed',
    async fetch(): Promise<QuoteInput[]> {
      const ids = [...symbolById.keys()].join(',');
      const body = coinsSchema.parse(
        await getJson(fetcher, `${COINGECKO_URL}?ids=${ids}&vs_currencies=egp`),
      );
      const asOf = new Date();
      return Object.entries(body).flatMap(([id, quote]) => {
        const symbol = symbolById.get(id);
        return symbol
          ? [{ kind: 'CRYPTO' as const, symbol, price: toPiastres(quote.egp), asOf }]
          : [];
      });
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
