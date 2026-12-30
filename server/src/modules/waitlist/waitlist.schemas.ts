import { z } from 'zod';
import { isoDate, pageMeta } from '../../lib/http/schemas.js';
import { GOVERNORATES } from './governorates.js';

const MAX_TAG_LENGTH = 100;

/** Campaign tags come from a link anyone can edit, so a bad one is trimmed and never blocks joining. */
export const campaignTag = z
  .string()
  .max(2000)
  .optional()
  .transform(
    (value) =>
      value?.replace(/\p{C}/gu, '').trim().toLowerCase().slice(0, MAX_TAG_LENGTH) || undefined,
  );

export const launchSchema = z
  .object({
    waitlist: z.boolean(),
    founderOffer: z.boolean().describe('Whether founding-member places are still open'),
    stocks: z.boolean().describe('False while stocks are shown as coming soon'),
  })
  .meta({ id: 'LaunchStatus' });

export const visitBody = z
  .object({ utmSource: campaignTag, utmCampaign: campaignTag })
  .meta({ id: 'PublicVisit' });

export const joinWaitlistBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(6).max(20),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    governorate: z.enum(GOVERNORATES),
    source: z.enum(['web', 'mobile']),
    utmSource: campaignTag,
    utmMedium: campaignTag,
    utmCampaign: campaignTag,
    utmContent: campaignTag,
    website: z
      .string()
      .max(200)
      .optional()
      .describe('Hidden from people on the form; anything here marks an automated sign-up'),
  })
  .meta({ id: 'JoinWaitlist' });

export type JoinWaitlistInput = z.infer<typeof joinWaitlistBody>;

export const waitlistPosition = z
  .object({
    position: z.number().int().min(1),
    founder: z.boolean().describe('Whether this position gets the founding-member offer'),
    alreadyJoined: z.boolean().describe('The number or email was on the list before this request'),
  })
  .meta({ id: 'WaitlistPosition' });

export const waitlistEntrySchema = z
  .object({
    id: z.uuid(),
    position: z.number().int(),
    founder: z.boolean(),
    name: z.string(),
    phone: z.string(),
    email: z.string().nullable(),
    governorate: z.enum(GOVERNORATES).nullable(),
    source: z.enum(['web', 'mobile']),
    utmSource: z.string().nullable(),
    utmMedium: z.string().nullable(),
    utmCampaign: z.string().nullable(),
    utmContent: z.string().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'WaitlistEntry' });

export const waitlistListResponse = z
  .object({ items: z.array(waitlistEntrySchema), meta: pageMeta })
  .meta({ id: 'WaitlistList' });

export const waitlistSummarySchema = z
  .object({
    visits: z.number().int(),
    joined: z.number().int(),
    sources: z.array(
      z.object({
        channel: z.enum(['web', 'mobile']),
        source: z.string().nullable().describe('Null when the link carried no campaign tags'),
        campaign: z.string().nullable(),
        visits: z.number().int(),
        joined: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'WaitlistSummary' });
