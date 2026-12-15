import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { loadMarket, type Change, type Market, type PricePoint } from './market.js';
import type { ManualPriceSource } from './price-source.js';
import type { QuoteInput } from './price-source.js';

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

  return { market, list, record };
}

export type PriceBook = ReturnType<typeof createPriceBook>;
