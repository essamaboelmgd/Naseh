import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema } from '../../lib/money.js';
import { transactionType } from '../transactions/transactions.schemas.js';

const name = z.string().trim().min(2).max(60);
export const createFamilyBody = z.object({ name, budget: amountSchema, currency: currencySchema });
export const updateFamilyBody = z
  .object({ name: name.optional(), budget: amountSchema.optional() })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field');
export const joinFamilyBody = z.object({ code: z.string().regex(/^[a-f0-9]{64}$/) });
export const sharingBody = z.object({ shareSpending: z.boolean() });

export const familySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    budget: z.number().int(),
    currency: z.string(),
    spent: z.number().int(),
    remaining: z.number().int(),
    percent: z.number().int(),
    owner: z.boolean(),
    shareSpending: z.boolean(),
    memberLimit: z.number().int().nullable(),
    inviteExpiresAt: isoDate
      .nullable()
      .describe('When the pending invitation ends; null without one or for other members'),
    members: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        owner: z.boolean(),
        isMe: z.boolean(),
        shareSpending: z.boolean(),
        spent: z.number().int(),
        sharePercent: z.number().int().min(0).max(100),
      }),
    ),
    recent: z.array(
      z.object({
        id: z.uuid(),
        memberId: z.uuid(),
        title: z.string().nullable(),
        type: transactionType,
        amount: z.number().int(),
        occurredAt: isoDate,
      }),
    ),
  })
  .meta({ id: 'Family' });
export const familyResponse = z.object({ family: z.union([familySchema, z.null()]) });
export const inviteResponse = z.object({ code: z.string(), expiresAt: isoDate });
