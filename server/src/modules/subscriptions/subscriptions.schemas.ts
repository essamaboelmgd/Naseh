import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { planLimitsSchema } from './plans.js';

export const planCode = z
  .string()
  .regex(/^[A-Z0-9_]{2,32}$/)
  .describe('FREE and PREMIUM are built in; the admin adds the rest');
export const billingInterval = z.enum(['MONTH', 'YEAR']);

export const planSchema = z
  .object({
    code: planCode,
    name: z.string(),
    nameEn: z.string(),
    description: z.string(),
    descriptionEn: z.string(),
    monthlyPrice: z.number().int().describe('Piastres; 0 on a paid plan means not sold monthly'),
    yearlyPrice: z.number().int().describe('Piastres; 0 on a paid plan means not sold yearly'),
    customDays: z.number().int().nullable().describe('Length of the fixed-length option'),
    customPrice: z.number().int().nullable().describe('Piastres for the fixed-length option'),
    highlighted: z.boolean(),
    limits: planLimitsSchema,
  })
  .meta({ id: 'Plan' });

export const subscriptionSchema = z
  .object({
    planCode,
    planName: z.string(),
    planNameEn: z.string(),
    status: z.enum(['FREE', 'TRIALING', 'ACTIVE']),
    source: z.enum(['TRIAL', 'ADMIN', 'PAYMENT', 'GIFT']).nullable(),
    interval: billingInterval.nullable(),
    currentPeriodEnd: isoDate.nullable(),
    cancelAtPeriodEnd: z.boolean(),
    trialAvailable: z.boolean(),
    limits: planLimitsSchema,
  })
  .meta({ id: 'Subscription' });

export const plansResponse = z.object({ plans: z.array(planSchema) });
