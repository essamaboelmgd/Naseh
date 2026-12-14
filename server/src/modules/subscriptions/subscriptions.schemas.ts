import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { planLimitsSchema } from './plans.js';

export const planCode = z.enum(['FREE', 'PREMIUM', 'FAMILY']);
export const billingInterval = z.enum(['MONTH', 'YEAR']);

export const planSchema = z
  .object({
    code: planCode,
    monthlyPrice: z.number().int().describe('Piastres'),
    yearlyPrice: z.number().int().describe('Piastres'),
    limits: planLimitsSchema,
  })
  .meta({ id: 'Plan' });

export const subscriptionSchema = z
  .object({
    planCode,
    status: z.enum(['FREE', 'TRIALING', 'ACTIVE']),
    source: z.enum(['TRIAL', 'ADMIN', 'PAYMENT']).nullable(),
    interval: billingInterval.nullable(),
    currentPeriodEnd: isoDate.nullable(),
    cancelAtPeriodEnd: z.boolean(),
    trialAvailable: z.boolean(),
    limits: planLimitsSchema,
  })
  .meta({ id: 'Subscription' });

export const plansResponse = z.object({ plans: z.array(planSchema) });
