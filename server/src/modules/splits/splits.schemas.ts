import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';
import { amountSchema } from '../../lib/money.js';
import { categoryRefSchema } from '../categories/categories.schemas.js';
import { accountRefSchema } from '../transactions/transactions.schemas.js';

export const splitMethod = z.enum(['EQUAL', 'ITEMS']);

const percent = z.number().min(0).max(30).describe('0 to 30, at most two decimals');
const name = z.string().trim().min(1).max(60);

export const participantSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    personId: z.uuid().nullable(),
    isMe: z.boolean(),
    share: z.number().int(),
    claimedPaidAt: isoDate.nullable().describe('They said they paid, from the public page'),
    settledAt: isoDate.nullable().describe('When their share was fully paid'),
    debtId: z.uuid().nullable(),
  })
  .meta({ id: 'SplitParticipant' });

export const splitItemSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    price: z.number().int().describe('Piastres, for one'),
    quantity: z.number().int(),
    assignees: z.array(z.uuid()).describe('Participant ids who share this item'),
  })
  .meta({ id: 'SplitItem' });

const splitFields = {
  id: z.uuid(),
  title: z.string(),
  occurredAt: isoDate,
  subtotal: z.number().int(),
  taxPercent: z.number(),
  servicePercent: z.number(),
  total: z.number().int(),
  currency: z.string(),
  method: splitMethod,
  paidByMe: z.boolean(),
  createdAt: isoDate,
};

export const splitSchema = z
  .object({
    ...splitFields,
    participantCount: z.number().int(),
    claimedCount: z.number().int(),
    settledCount: z.number().int(),
  })
  .meta({ id: 'SplitSummary' });

export const splitDetailSchema = z
  .object({
    ...splitFields,
    taxAmount: z.number().int(),
    serviceAmount: z.number().int(),
    account: z.union([accountRefSchema, z.null()]),
    category: z.union([categoryRefSchema, z.null()]),
    transactionId: z.uuid().nullable().describe("The expense recorded for the owner's own share"),
    publicToken: z.string(),
    publicUrlPath: z.string().describe('Path of the public page, for example /s/<token>'),
    participants: z.array(participantSchema),
    items: z.array(splitItemSchema),
  })
  .meta({ id: 'SplitDetail' });

export const splitListResponse = z
  .object({ items: z.array(splitSchema), meta: pageMeta })
  .meta({ id: 'SplitList' });

export const listSplitsQuery = pagination;

const participantInput = z.object({
  key: z.string().trim().min(1).max(40).describe('Your own label; items refer to it'),
  name,
  personId: z.uuid().nullish(),
  isMe: z.boolean().optional().describe('Exactly one participant is the user'),
});

const itemInput = z.object({
  name,
  price: amountSchema.describe('Piastres, for one'),
  quantity: z.number().int().min(1).max(100).default(1),
  assignees: z.array(z.string().trim().min(1).max(40)).min(1).max(30).describe('Participant keys'),
});

export const createSplitBody = z
  .object({
    title: z.string().trim().min(1).max(60),
    occurredAt: isoDate.optional().describe('Defaults to now'),
    method: splitMethod,
    subtotal: amountSchema.optional().describe('Required for EQUAL; ITEMS adds up its items'),
    taxPercent: percent.default(0),
    servicePercent: percent.default(0),
    participants: z.array(participantInput).min(2).max(30),
    items: z.array(itemInput).min(1).max(100).optional().describe('Required for ITEMS'),
    paidByMe: z.boolean().default(true),
    accountId: z.uuid().nullish().describe('Records what left this account; only when paidByMe'),
    categoryId: z.uuid().nullish().describe('Expense category for the own share'),
    createPeople: z
      .boolean()
      .default(false)
      .describe(
        'Reuse a saved person with the same name as a participant without personId; otherwise a new person is added',
      ),
    paidByPersonId: z.uuid().nullish().describe('Who paid, when not the user: a borrowed debt'),
  })
  .meta({ id: 'CreateSplit' });

export const previewSplitBody = createSplitBody
  .pick({
    method: true,
    subtotal: true,
    taxPercent: true,
    servicePercent: true,
    participants: true,
    items: true,
  })
  .meta({ id: 'PreviewSplit' });

export const splitPreviewResponse = z
  .object({
    subtotal: z.number().int(),
    taxAmount: z.number().int(),
    serviceAmount: z.number().int(),
    total: z.number().int(),
    shares: z.array(
      z.object({
        key: z.string().describe('The participant key from the request'),
        share: z.number().int().describe('Piastres, tax and service included'),
      }),
    ),
  })
  .meta({ id: 'SplitPreview' });

export const updateSplitBody = z
  .object({ title: z.string().trim().min(1).max(60) })
  .meta({ id: 'UpdateSplit' });

export const settleParticipantParams = z.object({ id: z.uuid(), pid: z.uuid() });

export const settleParticipantBody = z
  .object({ accountId: z.uuid().nullish() })
  .meta({ id: 'SettleParticipant' });

export const publicTokenParams = z.object({ token: z.string().min(10).max(64) });
export const publicParticipantParams = z.object({
  token: z.string().min(10).max(64),
  id: z.uuid(),
});

export const publicSplitSchema = z
  .object({
    title: z.string(),
    occurredAt: isoDate,
    total: z.number().int(),
    currency: z.string(),
    taxPercent: z.number(),
    servicePercent: z.number(),
    method: splitMethod,
    ownerName: z.string(),
    participants: z.array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        share: z.number().int(),
        claimedPaid: z.boolean(),
        settled: z.boolean(),
      }),
    ),
    items: z.array(
      z.object({
        name: z.string(),
        price: z.number().int(),
        quantity: z.number().int(),
        assignees: z.array(z.uuid()),
      }),
    ),
  })
  .meta({ id: 'PublicSplit' });
