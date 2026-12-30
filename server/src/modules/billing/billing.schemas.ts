import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';
import { planLimitsSchema } from '../subscriptions/plans.js';
import { planCode, planSchema } from '../subscriptions/subscriptions.schemas.js';

const MAX_PRICE = 100_000_000;
export const MAX_DAYS = 3660;

const price = z.number().int().min(0).max(MAX_PRICE).describe('Piastres');
const days = z.number().int().min(1).max(MAX_DAYS);
const term = z.enum(['MONTH', 'YEAR', 'CUSTOM']);
const orderStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELED', 'REFUNDED']);
const text = (max: number) => z.string().trim().min(1).max(max);
const promoCodeText = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{3,32}$/)
  .describe('Case does not matter');

export const adminPlansResponse = z
  .object({
    plans: z.array(
      planSchema.extend({
        active: z.boolean(),
        sortOrder: z.number().int(),
        builtIn: z.boolean().describe('FREE and PREMIUM: never deleted'),
        subscribers: z.number().int(),
        deletable: z.boolean().describe('False when deleting would only archive it'),
      }),
    ),
  })
  .meta({ id: 'AdminPlans' });

const planFields = {
  name: text(60),
  nameEn: text(60),
  description: z.string().trim().max(200),
  descriptionEn: z.string().trim().max(200),
  monthlyPrice: price,
  yearlyPrice: price,
  customDays: days.nullable(),
  customPrice: price.min(1).nullable(),
  highlighted: z.boolean(),
  active: z.boolean(),
  limits: planLimitsSchema,
};

export const createPlanBody = z
  .object({
    ...planFields,
    description: planFields.description.default(''),
    descriptionEn: planFields.descriptionEn.default(''),
    customDays: planFields.customDays.default(null),
    customPrice: planFields.customPrice.default(null),
    highlighted: planFields.highlighted.default(false),
    active: planFields.active.default(false).describe('New plans start hidden'),
  })
  .meta({ id: 'CreateSubscriptionPlan' });
export const updatePlanBody = z
  .object({ ...planFields, sortOrder: z.number().int().min(0).max(1000) })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change')
  .meta({ id: 'UpdateSubscriptionPlan' });
export const planParams = z.object({ code: planCode });
export const planRemoved = z
  .object({ result: z.enum(['deleted', 'archived']) })
  .meta({ id: 'PlanRemoved' });

const method = z.object({
  id: z.uuid(),
  name: z.string(),
  account: z.string(),
  instructions: z.string(),
});
export const methodsResponse = z
  .object({ methods: z.array(method) })
  .meta({ id: 'BillingMethods' });
export const adminMethodsResponse = z
  .object({ methods: z.array(method.extend({ active: z.boolean() })) })
  .meta({ id: 'AdminBillingMethods' });
export const saveMethodsBody = z
  .object({
    methods: z
      .array(
        z.object({
          id: z.uuid().optional(),
          name: text(60),
          account: text(120).describe('The number or handle people send the money to'),
          instructions: z.string().trim().max(300).default(''),
          active: z.boolean().default(true),
        }),
      )
      .max(10),
  })
  .meta({ id: 'SaveBillingMethods' });

export const quoteBody = z
  .object({ planCode, term, promoCode: promoCodeText.optional() })
  .meta({ id: 'QuoteRequest' });
export const quoteResponse = z
  .object({
    listPrice: z.number().int(),
    discount: z.number().int(),
    amount: z.number().int(),
    days: z.number().int(),
    promoCode: z.string().nullable(),
  })
  .meta({ id: 'Quote' });
export const placeOrderBody = z
  .object({
    planCode,
    term,
    promoCode: promoCodeText.optional(),
    methodId: z.uuid().optional().describe('Required unless the amount is 0'),
    reference: text(120).optional().describe('The number or name the money was sent from'),
    note: text(500).optional(),
    expectedAmount: price.describe('What the person saw; a different price now is refused'),
  })
  .meta({ id: 'PlaceOrder' });

const orderFields = {
  id: z.uuid(),
  planCode,
  planName: z.string(),
  planNameEn: z.string(),
  term,
  days: z.number().int(),
  listPrice: z.number().int(),
  discount: z.number().int(),
  amount: z.number().int(),
  promoCode: z.string().nullable(),
  status: orderStatus,
  method: z.string().nullable(),
  reference: z.string().nullable(),
  note: z.string().nullable(),
  reviewNote: z.string().nullable(),
  createdAt: isoDate,
  reviewedAt: isoDate.nullable(),
};
export const orderSchema = z.object(orderFields).meta({ id: 'SubscriptionOrder' });
export const ordersResponse = z
  .object({ orders: z.array(orderSchema) })
  .meta({ id: 'SubscriptionOrders' });
export const adminOrderSchema = z
  .object({
    ...orderFields,
    source: z.enum(['USER', 'ADMIN']),
    refundedAt: isoDate.nullable(),
    user: z
      .object({
        id: z.uuid(),
        name: z.string().nullable(),
        phone: z.string().nullable(),
        email: z.string().nullable(),
      })
      .nullable()
      .describe('Null once the account is deleted'),
    reviewer: z.object({ id: z.uuid(), name: z.string().nullable() }).nullable(),
    referenceReused: z.boolean().describe('Another account sent the same payment reference'),
  })
  .meta({ id: 'AdminOrder' });
export const listOrdersQuery = pagination.extend({
  status: orderStatus.optional(),
  search: z.string().max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export const adminOrdersResponse = z
  .object({
    items: z.array(adminOrderSchema),
    counts: z.record(orderStatus, z.number().int()),
    meta: pageMeta,
  })
  .meta({ id: 'AdminOrders' });
export const approveOrderBody = z
  .object({ days: days.optional(), amount: price.optional(), note: text(500).optional() })
  .meta({ id: 'ApproveOrder' });
export const rejectOrderBody = z
  .object({ reason: text(400).describe('Shown to the person') })
  .meta({ id: 'RejectOrder' });
export const refundOrderBody = z
  .object({ reason: text(400), endSubscription: z.boolean() })
  .meta({ id: 'RefundOrder' });
export const customChargeBody = z
  .object({
    id: z.uuid().describe('Made by the form, so sending it twice makes one charge'),
    userId: z.uuid(),
    planCode,
    days,
    amount: price.describe('Piastres received; 0 for a gift'),
    method: text(60).optional(),
    note: text(500).optional(),
  })
  .meta({ id: 'CustomCharge' });

const promoKind = z.enum(['DISCOUNT_PERCENT', 'DISCOUNT_AMOUNT', 'SIGNUP_GIFT']);
const promoTerms = {
  value: z.number().int().min(0).max(MAX_PRICE).describe('Percent, piastres, or 0 for a gift'),
  planCode: planCode.nullable(),
  days: days.nullable(),
  startsAt: isoDate.nullable(),
  endsAt: isoDate.nullable(),
  maxUses: z.number().int().min(1).max(1_000_000).nullable(),
  active: z.boolean(),
  note: z.string().trim().max(200).nullable(),
};
export const promoCodesResponse = z
  .object({
    codes: z.array(
      z.object({
        id: z.uuid(),
        code: z.string(),
        kind: promoKind,
        ...promoTerms,
        uses: z.number().int(),
        discounted: z.number().int().describe('Piastres taken off approved orders'),
        deletable: z.boolean(),
        createdAt: isoDate,
      }),
    ),
  })
  .meta({ id: 'PromoCodes' });
export const createPromoBody = z
  .object({
    code: promoCodeText,
    kind: promoKind,
    value: promoTerms.value.default(0),
    planCode: promoTerms.planCode.default(null),
    days: promoTerms.days.default(null),
    startsAt: promoTerms.startsAt.default(null),
    endsAt: promoTerms.endsAt.default(null),
    maxUses: promoTerms.maxUses.default(null),
    active: promoTerms.active.default(true),
    note: promoTerms.note.default(null),
  })
  .meta({ id: 'CreatePromoCode' });
export const updatePromoBody = z
  .object(promoTerms)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change')
  .meta({ id: 'UpdatePromoCode' });
export const redeemBody = z.object({ code: promoCodeText }).meta({ id: 'RedeemCode' });

const offerFields = {
  name: text(80),
  message: text(200).describe('What the person reads'),
  audience: z.enum(['NEW_ACCOUNTS', 'NEVER_RECORDED', 'NEW_OR_NEVER', 'FOUNDERS', 'ALL_FREE']),
  planCode,
  days,
  startsAt: isoDate,
  endsAt: isoDate,
  active: z.boolean(),
};
export const createOfferBody = z.object(offerFields).meta({ id: 'CreateOffer' });
export const updateOfferBody = z
  .object(offerFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change')
  .meta({ id: 'UpdateOffer' });
export const offersResponse = z
  .object({
    offers: z.array(
      z.object({
        id: z.uuid(),
        ...offerFields,
        claims: z.number().int(),
        createdAt: isoDate,
      }),
    ),
  })
  .meta({ id: 'Offers' });
export const availableOffer = z
  .object({
    offer: z
      .object({
        id: z.uuid(),
        message: z.string(),
        planName: z.string(),
        planNameEn: z.string(),
        days: z.number().int(),
        endsAt: isoDate,
      })
      .nullable(),
  })
  .meta({ id: 'AvailableOffer' });

export type CreatePlanInput = z.infer<typeof createPlanBody>;
export type UpdatePlanInput = z.infer<typeof updatePlanBody>;
export type SaveMethodsInput = z.infer<typeof saveMethodsBody>;
export type QuoteInput = z.infer<typeof quoteBody>;
export type PlaceOrderInput = z.infer<typeof placeOrderBody>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuery>;
export type ApproveOrderInput = z.infer<typeof approveOrderBody>;
export type RefundOrderInput = z.infer<typeof refundOrderBody>;
export type CustomChargeInput = z.infer<typeof customChargeBody>;
export type CreatePromoInput = z.infer<typeof createPromoBody>;
export type UpdatePromoInput = z.infer<typeof updatePromoBody>;
export type CreateOfferInput = z.infer<typeof createOfferBody>;
export type UpdateOfferInput = z.infer<typeof updateOfferBody>;
