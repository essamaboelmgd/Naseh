import { z } from 'zod';
import { parseDateKey } from '../../lib/period.js';
import { DAY } from '../../lib/time.js';

type Fetch = typeof fetch;

const TIMEOUT_MS = 10_000;
const MAX_AGE_MS = 4 * DAY;

/** Public-domain (CC0) daily rates, so no credit line is owed. The CDN copy can lag by days. */
const RATES_URLS = [
  'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
] as const;

const ratesSchema = z.object({
  date: z.iso.date(),
  usd: z.looseObject({ egp: z.number().positive() }),
});

export interface DollarRates {
  /** The day the rates were published for. */
  day: Date;
  egp: number;
  /** Units of a coin or currency one dollar buys, by lower-case code; null when not listed. */
  perDollar(code: string): number | null;
}

async function read(fetcher: Fetch, url: string, now: Date): Promise<DollarRates> {
  const response = await fetcher(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const { date, usd } = ratesSchema.parse(await response.json());
  const day = parseDateKey(date);
  if (now.getTime() - day.getTime() > MAX_AGE_MS) throw new Error(`${url} stopped at ${date}`);
  return {
    day,
    egp: usd.egp,
    perDollar(code) {
      const units = usd[code];
      return typeof units === 'number' && units > 0 ? units : null;
    },
  };
}

/** Today's dollar rates from the first address that has them. */
export async function dollarRates(
  fetcher: Fetch = fetch,
  now: Date = new Date(),
): Promise<DollarRates> {
  const failures: unknown[] = [];
  for (const url of RATES_URLS) {
    try {
      return await read(fetcher, url, now);
    } catch (error) {
      failures.push(error);
    }
  }
  throw new AggregateError(failures, `no dollar rate: ${failures.map(String).join('; ')}`);
}
