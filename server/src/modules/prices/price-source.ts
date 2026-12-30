import { Prisma, type PriceKind } from '../../generated/prisma/client.js';
import type { Database } from '../../lib/prisma.js';

export interface Quote {
  kind: PriceKind;
  symbol: string;
  name: string | null;
  /** Piastres per unit: gram, pound, share or whole coin. */
  price: bigint;
  /** Thousandths of a piastre, when the market prices finer than a piastre. */
  milliPrice: bigint | null;
  asOf: Date;
  source: string;
}

export interface QuoteInput {
  kind: PriceKind;
  symbol: string;
  name?: string | null;
  price: bigint;
  milliPrice?: bigint | null;
  asOf: Date;
}

export const quoteKey = (kind: PriceKind, symbol: string) => `${kind}:${symbol}`;

/** Where prices are read from. The manual provider below is the only implementation today. */
export interface PriceSource {
  readonly name: string;
  /** The newest quote of every instrument. */
  latest(): Promise<Map<string, Quote>>;
  /** The newest quote of every instrument recorded strictly before `cutoff`. */
  before(cutoff: Date): Promise<Map<string, Quote>>;
}

/**
 * A live feed (see feeds.ts). Fetchers only produce quotes; recording and alert checks
 * stay in one place. The feeds are free and keyless, so no secret is needed.
 */
export interface PriceFetcher {
  readonly name: string;
  fetch(): Promise<QuoteInput[]>;
}

interface QuoteRow {
  kind: PriceKind;
  symbol: string;
  name: string | null;
  price: bigint;
  milliPrice: bigint | null;
  asOf: Date;
  source: string;
}

const toQuotes = (rows: QuoteRow[]): Map<string, Quote> =>
  new Map(rows.map((row) => [quoteKey(row.kind, row.symbol), row satisfies Quote]));

export const MANUAL_SOURCE = 'manual';

/** Prices an admin types in. Quotes are append-only so history and day changes stay honest. */
export function createManualPriceSource(db: Database) {
  const source: PriceSource = {
    name: MANUAL_SOURCE,
    async latest() {
      return toQuotes(
        await db.$queryRaw<QuoteRow[]>(Prisma.sql`
          SELECT DISTINCT ON ("kind", "symbol") "kind", "symbol", "name", "price", "milliPrice", "asOf", "source"
          FROM "PriceQuote"
          ORDER BY "kind", "symbol", "asOf" DESC`),
      );
    },
    async before(cutoff) {
      return toQuotes(
        await db.$queryRaw<QuoteRow[]>(Prisma.sql`
          SELECT DISTINCT ON ("kind", "symbol") "kind", "symbol", "name", "price", "milliPrice", "asOf", "source"
          FROM "PriceQuote"
          WHERE "asOf" < ${cutoff}
          ORDER BY "kind", "symbol", "asOf" DESC`),
      );
    },
  };

  /** Writing the same instrument at the same moment replaces the earlier price. */
  async function record(inputs: readonly QuoteInput[], origin: string) {
    await db.$transaction(
      inputs.map((input) =>
        db.priceQuote.upsert({
          where: {
            kind_symbol_asOf: { kind: input.kind, symbol: input.symbol, asOf: input.asOf },
          },
          create: {
            kind: input.kind,
            symbol: input.symbol,
            name: input.name ?? null,
            price: input.price,
            milliPrice: input.milliPrice ?? null,
            asOf: input.asOf,
            source: origin,
          },
          update: {
            price: input.price,
            milliPrice: input.milliPrice ?? null,
            name: input.name ?? null,
            source: origin,
          },
        }),
      ),
    );
  }

  async function history(kind: PriceKind, symbol: string, from: Date, to: Date, limit: number) {
    return db.priceQuote.findMany({
      where: { kind, symbol, asOf: { gte: from, lte: to } },
      orderBy: { asOf: 'desc' },
      take: limit,
      select: { asOf: true, price: true, source: true },
    });
  }

  return { ...source, record, history };
}

export type ManualPriceSource = ReturnType<typeof createManualPriceSource>;
