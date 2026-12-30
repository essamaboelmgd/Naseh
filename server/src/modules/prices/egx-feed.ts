import { z } from 'zod';
import { dateKey, localDate, startOfLocalDay } from '../../lib/period.js';
import { HOUR, addMs } from '../../lib/time.js';
import type { PriceFetcher, QuoteInput } from './price-source.js';

type Fetch = typeof fetch;

const TIMEOUT_MS = 20_000;
const MINUTE = 60_000;
const SCANNER_URL = 'https://scanner.tradingview.com/egypt/scan';
const USD_RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const MAX_ROWS = 1000;

/** The exchange closes at 14:30 in Cairo, summer and winter. */
const CLOSES_AFTER_MIDNIGHT_MS = 14.5 * HOUR;
/** Quotes arrive 15 minutes late; until then today's price is still moving. */
const SETTLES_AFTER_MS = 20 * MINUTE;
/** A share that trades less than this many pounds a day on average is left out as illiquid. */
export const MIN_DAILY_TURNOVER = 100_000;

const COLUMNS = [
  'name',
  'description',
  'close',
  'volume',
  'average_volume_30d_calc',
  'currency',
  'time',
] as const;

const rowSchema = z
  .object({
    d: z.tuple([
      z.string().min(1),
      z.string().nullable(),
      z.number().nullable(),
      z.number().nullable(),
      z.number().nullable(),
      z.string().nullable(),
      z.number().nullable(),
    ]),
  })
  .transform(({ d: [symbol, name, close, volume, averageVolume, currency, time] }) => ({
    symbol,
    name,
    close,
    volume,
    averageVolume,
    currency,
    time,
  }));
const scanSchema = z.object({ totalCount: z.number().int(), data: z.array(rowSchema) });
const ratesSchema = z.object({
  result: z.literal('success'),
  rates: z.object({ EGP: z.number().positive() }),
});

type Row = z.output<typeof rowSchema>;

const TICKER = /^[A-Z0-9.]{1,12}$/;
/** Lines the exchange lists by their security number are rights issues and bonds, not shares. */
const SECURITY_NUMBER = /^EGS\d/;

/** When trading ended on the Cairo day that holds `moment`. Clocks only change on Fridays, a day off. */
export function egxClose(moment: Date): Date {
  const { year, month, day } = localDate(moment);
  return addMs(startOfLocalDay(year, month, day), CLOSES_AFTER_MIDNIGHT_MS);
}

async function getJson(fetcher: Fetch, url: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetcher(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

async function scan(fetcher: Fetch): Promise<Row[]> {
  const body = scanSchema.parse(
    await getJson(fetcher, SCANNER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        options: { lang: 'ar' },
        filter: [{ left: 'type', operation: 'equal', right: 'stock' }],
        columns: COLUMNS,
        sort: { sortBy: 'name', sortOrder: 'asc' },
        range: [0, MAX_ROWS],
      }),
    }),
  );
  if (body.data.length === 0 || body.data.length < body.totalCount) {
    throw new Error(`the scanner sent ${body.data.length} of ${body.totalCount} shares`);
  }
  return body.data;
}

function toQuote(row: Row, rate: number, now: Date): QuoteInput[] {
  const { symbol, name, close, volume, averageVolume, time } = row;
  if (!TICKER.test(symbol) || SECURITY_NUMBER.test(symbol)) return [];
  if (!close || close <= 0 || !volume || !time) return [];

  const pounds = close * rate;
  if ((averageVolume ?? volume) * pounds < MIN_DAILY_TURNOVER) return [];
  const asOf = egxClose(new Date(time * 1000));
  if (addMs(asOf, SETTLES_AFTER_MS) > now) return [];

  return [
    {
      kind: 'STOCK',
      symbol,
      name: name?.trim() || null,
      price: BigInt(Math.max(1, Math.round(pounds * 100))),
      milliPrice: BigInt(Math.max(1, Math.round(pounds * 100_000))),
      asOf,
    },
  ];
}

type Clock = () => Date;
const systemClock: Clock = () => new Date();

/**
 * Closing prices of the shares that really trade on the Egyptian Exchange. Run during trading
 * it returns nothing for today, so a moving price is never stored as a close.
 */
export function createEgxFeed(fetcher: Fetch = fetch, clock: Clock = systemClock): PriceFetcher {
  return {
    name: 'egx-feed',
    async fetch(): Promise<QuoteInput[]> {
      const rows = await scan(fetcher);
      const now = clock();
      return rows.filter((row) => row.currency === 'EGP').flatMap((row) => toQuote(row, 1, now));
    },
  };
}

/**
 * The few shares quoted in dollars, in pounds at the day's rate like gold. A feed of its own, so
 * a missing exchange rate never holds back the rest. Only today's session is recorded: there is
 * no rate for an earlier day.
 */
export function createEgxDollarFeed(
  fetcher: Fetch = fetch,
  clock: Clock = systemClock,
): PriceFetcher {
  return {
    name: 'egx-dollar-feed',
    async fetch(): Promise<QuoteInput[]> {
      const [rows, rates] = await Promise.all([
        scan(fetcher),
        getJson(fetcher, USD_RATES_URL).then((body) => ratesSchema.parse(body)),
      ]);
      const now = clock();
      return rows
        .filter((row) => row.currency === 'USD')
        .flatMap((row) => toQuote(row, rates.rates.EGP, now))
        .filter((quote) => dateKey(quote.asOf) === dateKey(now));
    },
  };
}
