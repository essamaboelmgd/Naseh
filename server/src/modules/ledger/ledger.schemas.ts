import { z } from 'zod';
import { pageMeta, pagination } from '../../lib/http/schemas.js';

export const ledgerKind = z.enum(['EXPENSE', 'AD_SPEND', 'DISTRIBUTION']);

const amount = z.number().int().nonnegative();
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

const ledgerFields = z.object({
  kind: ledgerKind,
  amount,
  day: z.iso.date(),
  category: optionalText(60),
  partner: optionalText(60),
  utmSource: optionalText(100),
  utmCampaign: optionalText(100),
  impressions: z.number().int().nonnegative().nullable().optional(),
  clicks: z.number().int().nonnegative().nullable().optional(),
  note: optionalText(300),
});

export const createLedgerBody = ledgerFields.meta({ id: 'CreateLedgerEntry' });

export const updateLedgerBody = ledgerFields
  .partial()
  .refine((value) => Object.keys(value).length > 0, { error: 'Nothing to update' })
  .meta({ id: 'UpdateLedgerEntry' });

export const ledgerListQuery = pagination
  .extend({
    kind: ledgerKind.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((value) => !value.from || !value.to || value.from <= value.to, {
    path: ['to'],
    error: 'to must be on or after from',
  })
  .meta({ id: 'LedgerListQuery' });

export const ledgerEntrySchema = z
  .object({
    id: z.uuid(),
    kind: ledgerKind,
    amount: z.number().int().nonnegative(),
    day: z.iso.date(),
    category: z.string().nullable(),
    partner: z.string().nullable(),
    utmSource: z.string().nullable(),
    utmCampaign: z.string().nullable(),
    impressions: z.number().int().nullable(),
    clicks: z.number().int().nullable(),
    note: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'LedgerEntry' });

export const ledgerListResponse = z
  .object({ items: z.array(ledgerEntrySchema), meta: pageMeta })
  .meta({ id: 'LedgerList' });

export type CreateLedgerInput = z.infer<typeof createLedgerBody>;
export type UpdateLedgerInput = z.infer<typeof updateLedgerBody>;
export type LedgerListInput = z.infer<typeof ledgerListQuery>;
