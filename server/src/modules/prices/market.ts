import type { PriceKind } from '../../generated/prisma/client.js';
import { divRound, ratioBp } from '../../lib/money.js';
import { startOfToday } from '../../lib/period.js';
import { HOUR, addMs } from '../../lib/time.js';
import { karatPrice, poundPrice, KARATS } from '../holdings/gold.js';
import { quoteKey, type PriceSource, type Quote } from './price-source.js';

/** A price older than this is shown with a warning. Markets and dealers rest on weekends. */
export const STALE_AFTER_HOURS: Record<PriceKind, number> = {
  GOLD: 48,
  STOCK: 96,
  CRYPTO: 48,
};

const WEEK_MS = 7 * 24 * HOUR;
export const GOLD_BASE_SYMBOL = '24';
export const GOLD_POUND_SYMBOL = 'POUND';
export const GOLD_ALERT_SYMBOLS = [...KARATS.map(String), GOLD_POUND_SYMBOL];

/** Unit prices are compared and multiplied in thousandths of a piastre. */
export const MILLI = 1000n;

export interface Change {
  amount: bigint;
  milliAmount: bigint;
  /** Basis points of the earlier price; null when that price was not positive. */
  bp: number | null;
}

export interface PricePoint {
  kind: PriceKind;
  symbol: string;
  name: string | null;
  price: bigint;
  /** The same price in thousandths of a piastre; use this one to value or compare. */
  milliPrice: bigint;
  asOf: Date;
  stale: boolean;
  source: string;
  /** Against the last price before today (Cairo); null when nothing was recorded today. */
  dayChange: Change | null;
  /** Against the last price a week ago or earlier; null without one. */
  weekChange: Change | null;
}

export interface Market {
  readonly now: Date;
  /** Stock and crypto prices by symbol. */
  point(kind: PriceKind, symbol: string): PricePoint | null;
  /** Gold per gram of one karat, derived from the 24 karat base price. */
  gold(karat: number): PricePoint | null;
  /** Gold pound: a manually set price when there is one, else its gold content. */
  goldPound(): PricePoint | null;
  /** The price an alert or holding of this instrument is measured against. */
  priceOf(kind: PriceKind, symbol: string): PricePoint | null;
  /** Every quoted instrument, derived gold prices included. */
  all(): PricePoint[];
}

type Transform = (price: bigint) => bigint;
const identity: Transform = (price) => price;

const milliOf = (quote: Quote, transform: Transform): bigint =>
  quote.milliPrice ?? transform(quote.price) * MILLI;

function change(latest: bigint, earlier: bigint): Change {
  const milliAmount = latest - earlier;
  return {
    amount: divRound(milliAmount, MILLI),
    milliAmount,
    bp: ratioBp(milliAmount, earlier),
  };
}

function buildPoint(
  now: Date,
  latest: Quote,
  dayRef: Quote | undefined,
  weekRef: Quote | undefined,
  symbol = latest.symbol,
  transform: Transform = identity,
): PricePoint {
  const milliPrice = milliOf(latest, transform);
  const quotedToday = latest.asOf >= startOfToday(now);
  return {
    kind: latest.kind,
    symbol,
    name: latest.name,
    price: transform(latest.price),
    milliPrice,
    asOf: latest.asOf,
    stale: now.getTime() - latest.asOf.getTime() > STALE_AFTER_HOURS[latest.kind] * HOUR,
    source: latest.source,
    dayChange: quotedToday && dayRef ? change(milliPrice, milliOf(dayRef, transform)) : null,
    weekChange:
      weekRef && weekRef.asOf < latest.asOf
        ? change(milliPrice, milliOf(weekRef, transform))
        : null,
  };
}

export async function loadMarket(source: PriceSource, now = new Date()): Promise<Market> {
  const [latest, beforeToday, beforeWeek] = await Promise.all([
    source.latest(),
    source.before(startOfToday(now)),
    source.before(addMs(now, -WEEK_MS)),
  ]);

  const point = (kind: PriceKind, symbol: string, transform?: Transform, as?: string) => {
    const key = quoteKey(kind, symbol);
    const quote = latest.get(key);
    return quote
      ? buildPoint(now, quote, beforeToday.get(key), beforeWeek.get(key), as ?? symbol, transform)
      : null;
  };

  const gold = (karat: number) =>
    point('GOLD', GOLD_BASE_SYMBOL, (base) => karatPrice(base, karat), String(karat));
  const goldPound = () =>
    point('GOLD', GOLD_POUND_SYMBOL) ??
    point('GOLD', GOLD_BASE_SYMBOL, poundPrice, GOLD_POUND_SYMBOL);

  return {
    now,
    point: (kind, symbol) => (kind === 'GOLD' ? null : point(kind, symbol)),
    gold,
    goldPound,
    priceOf(kind, symbol) {
      if (kind !== 'GOLD') return point(kind, symbol);
      if (symbol === GOLD_POUND_SYMBOL) return goldPound();
      return GOLD_ALERT_SYMBOLS.includes(symbol) ? gold(Number(symbol)) : null;
    },
    all() {
      const others = [...latest.values()]
        .filter((quote) => quote.kind !== 'GOLD')
        .map((quote) => point(quote.kind, quote.symbol));
      const golds = [...KARATS.map((karat) => gold(karat)), goldPound()];
      return [...golds, ...others].filter((entry): entry is PricePoint => entry !== null);
    },
  };
}
