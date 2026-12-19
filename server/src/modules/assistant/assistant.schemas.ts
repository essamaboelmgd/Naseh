import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema } from '../../lib/money.js';

export const askBody = z
  .strictObject({
    message: z.string().trim().min(1).max(2000),
    consent: z
      .literal(true)
      .describe(
        'Permission to send this message, financial aggregates and limited account/category context to Gemini',
      ),
    remember: z
      .boolean()
      .optional()
      .describe('Retain and send recent conversation turns to Gemini'),
  })
  .meta({ id: 'AssistantAsk' });

export const proposalSchema = z
  .strictObject({
    type: z.enum(['EXPENSE', 'INCOME']),
    accountId: z.uuid(),
    categoryId: z.uuid(),
    amount: amountSchema,
    currency: currencySchema,
    title: z.string().trim().min(1).max(60),
    occurredAt: isoDate,
  })
  .meta({ id: 'AssistantTransactionProposal' });

export const providerReplySchema = z.strictObject({
  reply: z.string().trim().min(1).max(2000),
  transaction: proposalSchema.nullable(),
});

export const actionSchema = z
  .object({
    id: z.uuid(),
    status: z.enum(['PENDING', 'CONFIRMED', 'UNDONE']),
    transaction: proposalSchema,
    transactionId: z.uuid().nullable(),
    createdAt: isoDate,
    expiresAt: isoDate,
  })
  .meta({ id: 'AssistantAction' });

export const askResult = z
  .object({
    reply: z.string(),
    action: actionSchema.nullable(),
  })
  .meta({ id: 'AssistantAnswer' });

const money = z.number().int().describe('Integer minor units (piastres for EGP)');

export const contextSchema = z
  .object({
    enabled: z.boolean(),
    currency: currencySchema,
    period: z.object({ start: isoDate, end: isoDate }),
    income: money,
    spending: money,
    safeToSpend: z.object({
      availableToday: money,
      dailyAllowance: money,
      status: z.enum(['OK', 'TODAY_USED', 'OVER', 'NO_INCOME']),
    }),
  })
  .meta({ id: 'AssistantContext' });

export const historySchema = z
  .object({
    items: z.array(
      z.object({
        id: z.uuid(),
        message: z.string(),
        reply: z.string(),
        createdAt: isoDate,
        action: actionSchema.nullable(),
      }),
    ),
  })
  .meta({ id: 'AssistantHistory' });
