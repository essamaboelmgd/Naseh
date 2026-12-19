import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { MAX_AMOUNT, amountSchema } from '../../lib/money.js';
import { PAYOUT_FREQUENCIES } from './certificates.js';
import { quantitySchema } from './quantity.js';

export const holdingKind = z.enum([
  'GOLD',
  'STOCK',
  'CERTIFICATE',
  'REAL_ESTATE',
  'CRYPTO',
  'OTHER',
  'FUND',
]);
export const goldForm = z.enum(['GRAMS', 'POUND']);
export const payoutFrequency = z.enum(PAYOUT_FREQUENCIES);
export const holdingUnit = z.enum(['GRAM', 'POUND', 'SHARE', 'COIN', 'NONE']);
export const priceStatus = z.enum([
  'FRESH',
  'STALE',
  'MISSING',
  'MISSING_PROVIDER',
  'NOT_APPLICABLE',
]);
export const valueSource = z.enum(['PRICE', 'COST', 'MANUAL', 'CERTIFICATE']);
export const certificateStatus = z.enum(['PENDING', 'ACTIVE', 'MATURED', 'REDEEMED']);
const tradeType = z.enum(['BUY', 'SELL']);

const karat = z.union([z.literal(24), z.literal(21), z.literal(18)]);
const money = z.number().int();
const nullableMoney = money.nullable();

export const certificateSchema = z
  .object({
    principal: money,
    annualRateBp: z.number().int().describe('2700 is 27.00% a year'),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    payoutFrequency,
    status: certificateStatus,
    termDays: z.number().int(),
    elapsedDays: z.number().int(),
    daysToMaturity: z.number().int(),
    accruedInterest: money.describe('Estimated contractual interest accrued by actual days of 365'),
    paidInterest: money.describe('Actual cash interest recorded by the user'),
    scheduledPaidInterest: money
      .optional()
      .describe('Estimated interest due by the scheduled payout dates'),
    unpaidInterest: money.describe(
      'Estimated accrued interest less recorded cash interest, floored at zero',
    ),
    totalInterest: money.describe('Estimated contractual interest over the whole term'),
    payoutAmount: nullableMoney.describe('The advertised payout per period; null at maturity only'),
    monthlyIncome: nullableMoney.describe(
      'Estimated principal x rate / 12; null when paid at maturity',
    ),
    lastPayoutDate: z.iso.date().nullable(),
    nextPayoutDate: z.iso.date().nullable(),
  })
  .meta({ id: 'CertificateTerms' });

export const holdingSchema = z
  .object({
    id: z.uuid(),
    currency: z.literal('EGP').describe('Currency of holding values, costs and market prices'),
    kind: holdingKind,
    investmentTypeId: z.uuid().nullable().optional(),
    name: z.string().nullable().describe('What the user typed, else the market name'),
    symbol: z.string().nullable(),
    karat: karat.nullable(),
    goldForm: goldForm.nullable(),
    unit: holdingUnit,
    quantity: z
      .string()
      .nullable()
      .describe('Decimal string; null for certificates and manual assets'),
    averageCost: nullableMoney.describe('Piastres per unit'),
    costBasis: nullableMoney.describe('Total paid, piastres'),
    unitPrice: nullableMoney.describe('Current price per unit'),
    value: money.describe('Current value in piastres'),
    valueSource: valueSource.describe('COST means no price is recorded yet'),
    valueAsOf: isoDate.nullable(),
    priceStatus,
    profit: nullableMoney.describe(
      'Value minus cost; recorded interest less principal loss for redeemed certificates',
    ),
    profitBp: z.number().int().nullable(),
    realizedProfit: money.describe(
      'Realized net profit from sales or certificate redemption and actual interest',
    ),
    cashYield: money.optional().describe('Recorded cash distributions'),
    reinvestedYield: money.optional().describe('Recorded reinvested distributions'),
    dayChangeAmount: nullableMoney.describe('Value change since the last price before today'),
    dayChangeBp: z.number().int().nullable(),
    weekChangeBp: z.number().int().nullable(),
    certificate: certificateSchema.nullable(),
    redemption: z
      .object({
        amount: money,
        accountId: z.uuid().nullable(),
        occurredAt: isoDate,
        principalLoss: money,
      })
      .nullable()
      .optional(),
    note: z.string().nullable(),
    closed: z.boolean(),
    closedAt: isoDate.nullable(),
    createdAt: isoDate,
    updatedAt: isoDate,
  })
  .meta({ id: 'Holding' });

export const tradeSchema = z
  .object({
    id: z.uuid(),
    type: tradeType,
    accountId: z
      .uuid()
      .nullable()
      .optional()
      .describe('Account that funded or received this trade'),
    quantity: z.string(),
    amount: money.describe('Total paid or received'),
    unitPrice: money.describe('Average price per unit of this trade'),
    realizedProfit: nullableMoney,
    occurredAt: isoDate,
  })
  .meta({ id: 'HoldingTrade' });

const kindTotal = z.object({ kind: holdingKind, count: z.number().int(), value: money });

export const holdingListResponse = z
  .object({
    holdings: z.array(holdingSchema),
    summary: z.object({
      count: z.number().int(),
      value: money,
      invested: money.describe('Cost of the holdings that have one'),
      profit: money.describe('Over the holdings that have a cost'),
      profitBp: z.number().int().nullable(),
      realizedProfit: money,
      dayChangeAmount: money,
      monthlyFixedIncome: money.describe('Estimated monthly contractual certificate payouts'),
      pricesStale: z.boolean().describe('Some value rests on a stale or missing price'),
      byKind: z.array(kindTotal),
    }),
  })
  .meta({ id: 'HoldingList' });

export const yieldSchema = z.object({
  id: z.uuid(),
  disposition: z.enum(['CASH', 'REINVESTED']),
  amount: money,
  accountId: z.uuid().nullable(),
  occurredAt: isoDate,
});

export const holdingDetailResponse = z
  .object({
    holding: holdingSchema,
    trades: z.array(tradeSchema),
    yields: z.array(yieldSchema).optional(),
  })
  .meta({ id: 'HoldingDetail' });

const kindList = (value: string) => value.split(',').map((entry) => entry.trim());

export const listHoldingsQuery = z.object({
  kind: z
    .string()
    .optional()
    .describe('Comma separated kinds, for example STOCK,CERTIFICATE,CRYPTO')
    .refine(
      (value) => !value || kindList(value).every((kind) => holdingKind.safeParse(kind).success),
      {
        error: 'Unknown holding kind',
      },
    ),
  includeClosed: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});

export const parseKinds = (value: string | undefined) =>
  value ? z.array(holdingKind).parse(kindList(value)) : [];

const costFields = {
  averageCost: amountSchema.optional().describe('Piastres per unit; give this or totalCost'),
  totalCost: z.number().int().min(0).max(MAX_AMOUNT).optional().describe('Total paid, piastres'),
};

const exactlyOneCost = {
  check: (value: { averageCost?: number | undefined; totalCost?: number | undefined }) =>
    (value.averageCost === undefined) !== (value.totalCost === undefined),
  options: { error: 'Give either averageCost or totalCost', path: ['totalCost'] },
};

const note = z.string().trim().max(200);
const name = z.string().trim().min(1).max(60);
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
const linkedAccount = z
  .uuid()
  .optional()
  .describe('Explicit EGP account purchase or sale; omitted for tracking only');
const bought = isoDate.optional().describe('When it was bought; defaults to now');
const investmentTypeId = z.uuid().optional();

export const createHoldingBody = z
  .discriminatedUnion('kind', [
    z
      .object({
        kind: z.literal('GOLD'),
        investmentTypeId,
        name: name.optional(),
        goldForm: goldForm.default('GRAMS').describe('POUND counts gold pounds of 8 g at 21 karat'),
        karat: karat.optional().describe('Required for GRAMS; a pound is always 21'),
        quantity: quantitySchema.describe('Grams (3 decimals) or pounds (2 decimals)'),
        ...costFields,
        note: note.nullish(),
        boughtAt: bought,
        accountId: linkedAccount,
      })
      .refine(exactlyOneCost.check, exactlyOneCost.options),
    z
      .object({
        kind: z.literal('STOCK'),
        investmentTypeId,
        symbol: stockSymbol,
        name: name.optional(),
        quantity: quantitySchema.describe('Whole shares'),
        ...costFields,
        note: note.nullish(),
        boughtAt: bought,
        accountId: linkedAccount,
      })
      .refine(exactlyOneCost.check, exactlyOneCost.options),
    z
      .object({
        kind: z.literal('CRYPTO'),
        investmentTypeId,
        symbol: cryptoSymbol,
        name: name.optional(),
        quantity: quantitySchema.describe('Coins, up to 8 decimals'),
        ...costFields,
        note: note.nullish(),
        boughtAt: bought,
        accountId: linkedAccount,
      })
      .refine(exactlyOneCost.check, exactlyOneCost.options),
    z.strictObject({
      kind: z.literal('CERTIFICATE'),
      investmentTypeId,
      name,
      principal: amountSchema,
      annualRateBp: z.number().int().min(1).max(10_000),
      startDate: z.iso.date(),
      endDate: z.iso.date(),
      payoutFrequency,
      note: note.nullish(),
    }),
    z.strictObject({
      kind: z.enum(['REAL_ESTATE', 'OTHER', 'FUND']),
      investmentTypeId,
      name,
      manualValue: amountSchema.describe('What it is worth today, by the owner’s estimate'),
      boughtAt: bought,
      totalCost: z.number().int().min(0).max(MAX_AMOUNT).optional(),
      note: note.nullish(),
    }),
  ])
  .meta({ id: 'CreateHolding' });

export const updateHoldingBody = z
  .object({
    name: name.nullable().optional(),
    investmentTypeId: z.uuid().nullable().optional(),
    note: note.nullable().optional(),
    quantity: quantitySchema.optional().describe('Correct the quantity without recording a trade'),
    ...costFields,
    manualValue: amountSchema.optional().describe('Real estate and other assets only'),
    principal: amountSchema.optional(),
    annualRateBp: z.number().int().min(1).max(10_000).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    payoutFrequency: payoutFrequency.optional(),
    closed: z
      .boolean()
      .optional()
      .describe('Close or reopen a certificate or manual asset; sell quantity-based holdings'),
  })
  .refine((value) => value.averageCost === undefined || value.totalCost === undefined, {
    error: 'Give either averageCost or totalCost, not both',
    path: ['totalCost'],
  })
  .meta({ id: 'UpdateHolding' });

const tradeFields = {
  accountId: linkedAccount,
  quantity: quantitySchema,
  unitPrice: amountSchema.optional().describe('Piastres per unit; give this or totalAmount'),
  totalAmount: amountSchema.optional().describe('Total paid or received, piastres'),
  occurredAt: isoDate.optional().describe('Defaults to now'),
};

const exactlyOneAmount = {
  check: (value: { unitPrice?: number | undefined; totalAmount?: number | undefined }) =>
    (value.unitPrice === undefined) !== (value.totalAmount === undefined),
  options: { error: 'Give either unitPrice or totalAmount', path: ['totalAmount'] },
};

export const tradeBody = z
  .object(tradeFields)
  .refine(exactlyOneAmount.check, exactlyOneAmount.options)
  .meta({ id: 'HoldingTradeInput' });

export const recordYieldBody = z.discriminatedUnion('disposition', [
  z.strictObject({
    disposition: z.literal('CASH'),
    amount: amountSchema,
    accountId: linkedAccount,
    manualValue: z
      .number()
      .int()
      .min(0)
      .max(MAX_AMOUNT)
      .optional()
      .describe('Confirmed current fund value after distribution'),
    occurredAt: isoDate.optional(),
  }),
  z.strictObject({
    disposition: z.literal('REINVESTED'),
    amount: amountSchema,
    manualValue: z.number().int().min(0).max(MAX_AMOUNT),
    occurredAt: isoDate.optional(),
  }),
]);

export const yieldParams = z.object({ id: z.uuid(), yieldId: z.uuid() });
export const voidYieldBody = z.strictObject({
  manualValue: z.number().int().min(0).max(MAX_AMOUNT).optional(),
});
export const redeemCertificateBody = z.strictObject({
  amount: z
    .number()
    .int()
    .min(0)
    .max(MAX_AMOUNT)
    .describe('Actual principal returned after any principal penalty, excluding interest'),
  accountId: linkedAccount,
  occurredAt: isoDate.optional(),
});

export const investmentTypeSchema = z.object({
  id: z.uuid(),
  kind: holdingKind,
  nameAr: name,
  nameEn: name,
  active: z.boolean(),
});
export const investmentTypesResponse = z.object({ types: z.array(investmentTypeSchema) });
export const createInvestmentTypeBody = z.strictObject({
  kind: holdingKind,
  nameAr: name,
  nameEn: name,
});
export const updateInvestmentTypeBody = z.strictObject({
  nameAr: name.optional(),
  nameEn: name.optional(),
  active: z.boolean().optional(),
});
