import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { addMs, DAY } from '../../lib/time.js';
import { loadMarket, type Change, type Market, type PricePoint } from './market.js';
import { MAX_HISTORY_POINTS } from './prices.schemas.js';
import type { ManualPriceSource } from './price-source.js';
import type { QuoteInput } from './price-source.js';

/** Longer than any holiday of the exchange. */
const LISTED_FOR_DAYS = 30;
const MAX_FUTURE_MS = 5 * 60_000;

const presentChange = (change: Change | null) =>
  change ? { amount: toNumber(change.amount), bp: change.bp } : null;

export function presentPrice(point: PricePoint) {
  return {
    kind: point.kind,
    symbol: point.symbol,
    name: point.name,
    price: toNumber(point.price),
    asOf: point.asOf.toISOString(),
    stale: point.stale,
    source: point.source,
    dayChange: presentChange(point.dayChange),
    weekChange: presentChange(point.weekChange),
  };
}

export const presentChangeOf = presentChange;

interface Dependencies {
  db: Database;
  source: ManualPriceSource;
}

/** Reading prices and writing new ones. Alerts react to writes in `price-updates.ts`. */
export function createPriceBook({ source }: Dependencies) {
  const market = (now = new Date()): Promise<Market> => loadMarket(source, now);

  async function list(kind?: PricePoint['kind']) {
    const points = (await market()).all().filter((point) => !kind || point.kind === kind);
    return { prices: points.map(presentPrice) };
  }

  /** What people pick from: a share without a trade for weeks is no longer offered. */
  async function tradable(kind?: PricePoint['kind'], now = new Date()) {
    const cutoff = addMs(now, -LISTED_FOR_DAYS * DAY);
    const points = (await market(now))
      .all()
      .filter((point) => !kind || point.kind === kind)
      .filter((point) => point.kind !== 'STOCK' || point.asOf >= cutoff);
    return { prices: points.map(presentPrice) };
  }

  async function history(kind: PricePoint['kind'], symbol: string, days: number, now = new Date()) {
    const from = addMs(now, -days * DAY);
    const quotes = await source.history(kind, symbol, from, now, MAX_HISTORY_POINTS + 1);
    return {
      kind,
      symbol,
      from: from.toISOString(),
      to: now.toISOString(),
      points: quotes
        .slice(0, MAX_HISTORY_POINTS)
        .reverse()
        .map((quote) => ({
          asOf: quote.asOf.toISOString(),
          price: toNumber(quote.price),
          source: quote.source,
        })),
      truncated: quotes.length > MAX_HISTORY_POINTS,
    };
  }

  function assertNotFuture(inputs: readonly QuoteInput[], now: Date) {
    const future = inputs.find((input) => input.asOf.getTime() > now.getTime() + MAX_FUTURE_MS);
    if (future) {
      throw new AppError('VALIDATION_FAILED', 'A price cannot be dated in the future', {
        field: 'asOf',
        reason: 'IN_FUTURE',
        symbol: future.symbol,
      });
    }
  }

  async function record(inputs: readonly QuoteInput[], origin: string, now = new Date()) {
    assertNotFuture(inputs, now);
    await source.record(inputs, origin);
  }

  return { market, list, tradable, history, record };
}

export type PriceBook = ReturnType<typeof createPriceBook>;
