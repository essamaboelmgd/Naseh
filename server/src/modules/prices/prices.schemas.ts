import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { GOLD_POUND_SYMBOL } from './market.js';

/** A hundred million pounds per unit, in piastres. Anything above is a typo. */
export const MAX_PRICE = 100_000_000_000;

export const priceKind = z.enum(['GOLD', 'STOCK', 'CRYPTO']);

const stockSymbol = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9.]{1,12}$/, 'Use the exchange symbol, for example COMI');
const cryptoSymbol = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,10}$/, 'Use the coin symbol, for example BTC');
const goldBaseSymbol = z.literal('24').describe('The base price per gram of 24 karat');
const goldPoundSymbol = z.literal(GOLD_POUND_SYMBOL).describe('Optional price of one gold pound');
const goldAlertSymbol = z.enum(['24', '21', '18', GOLD_POUND_SYMBOL]);

export const unitPrice = z.number().int().positive().max(MAX_PRICE);

export const changeSchema = z.object({
  amount: z.number().int().describe('Piastres per unit, negative when the price fell'),
  bp: z.number().int().nullable().describe('Basis points of the earlier price (550 is 5.50%)'),
});

export const pricePointSchema = z
  .object({
    kind: priceKind,
    symbol: z.string().describe('GOLD: 24, 21, 18 or POUND; otherwise the market symbol'),
    name: z.string().nullable(),
    price: z.number().int().describe('Piastres per gram, pound, share or whole coin'),
    asOf: isoDate,
    stale: z.boolean().describe('The price is older than its market normally goes without news'),
    source: z.string().describe('manual or the name of the feed that supplied it'),
    dayChange: changeSchema.nullable().describe('Null unless a price was recorded today'),
    weekChange: changeSchema.nullable(),
  })
  .meta({ id: 'PricePoint' });

export const priceListQuery = z.object({ kind: priceKind.optional() });

export const priceListResponse = z
  .object({ prices: z.array(pricePointSchema) })
  .meta({ id: 'PriceList' });

export const MAX_HISTORY_POINTS = 1000;

export const priceHistoryQuery = z
  .object({
    kind: priceKind,
    symbol: z
      .string()
      .trim()
      .toUpperCase()
      .describe('Exchange or coin symbol; GOLD: 24 or POUND (recorded quotes)'),
    days: z.coerce
      .number()
      .int()
      .min(1)
      .max(365)
      .default(30)
      .describe('Rolling days ending at the request time'),
  })
  .refine(
    ({ kind, symbol }) => {
      if (kind === 'GOLD') return symbol === '24' || symbol === GOLD_POUND_SYMBOL;
      return (kind === 'STOCK' ? stockSymbol : cryptoSymbol).safeParse(symbol).success;
    },
    { path: ['symbol'], error: 'Invalid recorded symbol for this price kind' },
  );

export const priceHistoryResponse = z
  .object({
    kind: priceKind,
    symbol: z.string(),
    from: isoDate,
    to: isoDate,
    points: z
      .array(
        z.object({
          asOf: isoDate,
          price: z.number().int().describe('Recorded piastres per unit'),
          source: z.string(),
        }),
      )
      .max(MAX_HISTORY_POINTS)
      .describe('Recorded quotes in ascending timestamp order; gaps are retained'),
    truncated: z
      .boolean()
      .describe('True if only the newest 1000 quotes in the range are returned'),
  })
  .meta({ id: 'PriceHistory' });

const quoteBase = {
  price: unitPrice,
  asOf: isoDate.optional().describe('Defaults to now; cannot be in the future'),
};

export const quoteInputSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('GOLD'),
      symbol: z.union([goldBaseSymbol, goldPoundSymbol]),
      ...quoteBase,
    }),
    z.object({
      kind: z.literal('STOCK'),
      symbol: stockSymbol,
      name: z.string().trim().min(1).max(60).optional(),
      ...quoteBase,
    }),
    z.object({
      kind: z.literal('CRYPTO'),
      symbol: cryptoSymbol,
      name: z.string().trim().min(1).max(60).optional(),
      ...quoteBase,
    }),
  ])
  .meta({ id: 'PriceQuoteInput' });

export const setPricesBody = z
  .object({ prices: z.array(quoteInputSchema).min(1).max(100) })
  .meta({ id: 'SetPrices' });

export const setPricesResponse = z
  .object({
    prices: z.array(pricePointSchema),
    alertsTriggered: z.number().int(),
  })
  .meta({ id: 'SetPricesResult' });

export const alertStatus = z.enum(['ACTIVE', 'PAUSED', 'TRIGGERED']);
export const alertDirection = z.enum(['ABOVE', 'BELOW']);

export const alertSchema = z
  .object({
    id: z.uuid(),
    kind: priceKind,
    symbol: z.string(),
    name: z.string().nullable(),
    direction: alertDirection,
    target: z.number().int().describe('Piastres per unit'),
    enabled: z.boolean(),
    status: alertStatus.describe('TRIGGERED stays until the alert is switched on again'),
    currentPrice: z.number().int().nullable(),
    priceStale: z.boolean(),
    triggeredAt: isoDate.nullable(),
    triggeredPrice: z.number().int().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'PriceAlert' });

export const alertListResponse = z
  .object({ alerts: z.array(alertSchema) })
  .meta({ id: 'PriceAlertList' });

export const alertEventSchema = z
  .object({
    id: z.uuid(),
    alertId: z.uuid(),
    kind: priceKind,
    symbol: z.string(),
    direction: alertDirection,
    target: z.number().int(),
    price: z.number().int(),
    occurredAt: isoDate,
  })
  .meta({ id: 'PriceAlertEvent' });

export const alertEventsResponse = z
  .object({ events: z.array(alertEventSchema) })
  .meta({ id: 'PriceAlertEvents' });

export const createAlertBody = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('GOLD'),
      symbol: goldAlertSymbol.describe('24, 21, 18 or POUND'),
      direction: alertDirection,
      target: unitPrice,
    }),
    z.object({
      kind: z.literal('STOCK'),
      symbol: stockSymbol,
      direction: alertDirection,
      target: unitPrice,
    }),
    z.object({
      kind: z.literal('CRYPTO'),
      symbol: cryptoSymbol,
      direction: alertDirection,
      target: unitPrice,
    }),
  ])
  .meta({ id: 'CreatePriceAlert' });

export const updateAlertBody = z
  .object({
    direction: alertDirection.optional(),
    target: unitPrice.optional(),
    enabled: z.boolean().optional().describe('Switching on re-arms an alert that already fired'),
  })
  .meta({ id: 'UpdatePriceAlert' });
