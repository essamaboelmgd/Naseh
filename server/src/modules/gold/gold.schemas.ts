import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { holdingSchema } from '../holdings/holdings.schemas.js';
import { alertSchema, changeSchema } from '../prices/prices.schemas.js';

const money = z.number().int();

export const goldKaratSchema = z.object({
  karat: z.union([z.literal(24), z.literal(21), z.literal(18)]),
  pricePerGram: money.nullable().describe('Derived from the 24 karat base price'),
  dayChange: changeSchema.nullable(),
  weekChange: changeSchema.nullable(),
  grams: z.string().describe('The user’s grams of this karat, "0" when none'),
  value: money,
});

export const goldResponse = z
  .object({
    hasPrice: z.boolean().describe('False until an admin has set the first gold price'),
    asOf: isoDate.nullable(),
    stale: z.boolean(),
    value: money.describe('All gold at today’s price'),
    cost: money,
    profit: money,
    profitBp: z.number().int().nullable(),
    totalGrams: z.string().describe('Grams plus 8 g per gold pound, not adjusted for karat'),
    weekChangeBp: z.number().int().nullable().describe('Gold price change over the week'),
    dayChangeAmount: money.describe('Change in the value of the user’s gold since yesterday'),
    karats: z.array(goldKaratSchema).describe('24, 21 and 18 karat, even without holdings'),
    pound: z.object({
      pricePerPound: money.nullable(),
      dayChange: changeSchema.nullable(),
      pieces: z.string().describe('Gold pounds held, "0" when none'),
      value: money,
    }),
    holdings: z.array(holdingSchema),
    alerts: z.array(alertSchema).describe('Gold price alerts'),
  })
  .meta({ id: 'GoldOverview' });
