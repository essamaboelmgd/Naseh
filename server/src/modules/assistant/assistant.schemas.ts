import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { dateKey, parseDateKey } from '../../lib/period.js';
import { amountSchema, currencySchema } from '../../lib/money.js';

export const askBody = z
  .strictObject({
    message: z.string().trim().min(1).max(2000),
    consent: z
      .literal(true)
      .describe(
        'Permission to send this message, the open chat, financial aggregates and limited account/category context to the AI provider',
      ),
    remember: z
      .boolean()
      .optional()
      .describe('Keep this conversation on the server so it shows again later'),
    history: z
      .array(
        z.strictObject({
          message: z.string().trim().min(1).max(2000),
          reply: z.string().trim().min(1).max(4000),
        }),
      )
      .max(50)
      .optional()
      .describe('Earlier turns of the open chat, oldest first, so follow-up questions make sense'),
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

const NOON_MS = 12 * 60 * 60 * 1000;

/** Models often answer with a bare local day; today means now, any other day means its noon in Cairo. */
export function proposalTime(value: string, now: Date): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (value === dateKey(now)) return now.toISOString();
  return new Date(parseDateKey(value).getTime() + NOON_MS).toISOString();
}

export const providerReplySchema = z.strictObject({
  reply: z.string().trim().min(1).max(2000),
  transaction: proposalSchema.extend({ occurredAt: z.union([isoDate, z.iso.date()]) }).nullable(),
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
