import { z } from 'zod';
import { isoDate, pageMeta } from '../../lib/http/schemas.js';

export const launchSchema = z.object({ waitlist: z.boolean() }).meta({ id: 'LaunchStatus' });

export const joinWaitlistBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(6).max(20),
    email: z
      .union([z.email().max(254), z.literal('')])
      .optional()
      .transform((value) => value?.toLowerCase() || undefined),
    source: z.enum(['web', 'mobile']),
  })
  .meta({ id: 'JoinWaitlist' });

export const waitlistPosition = z
  .object({ position: z.number().int().min(1) })
  .meta({ id: 'WaitlistPosition' });

export const waitlistEntrySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    phone: z.string(),
    email: z.string().nullable(),
    source: z.enum(['web', 'mobile']),
    createdAt: isoDate,
  })
  .meta({ id: 'WaitlistEntry' });

export const waitlistListResponse = z
  .object({ items: z.array(waitlistEntrySchema), meta: pageMeta })
  .meta({ id: 'WaitlistList' });
