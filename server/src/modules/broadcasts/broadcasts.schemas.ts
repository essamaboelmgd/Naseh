import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';
import { GOVERNORATES } from '../waitlist/governorates.js';

const safeLink = z
  .string()
  .trim()
  .max(200)
  .refine(
    (value) =>
      value.startsWith('/') &&
      !value.startsWith('//') &&
      !value.includes('//') &&
      !value.includes('\\') &&
      !/^[a-z][a-z\d+.-]*:/i.test(value),
    'Link must be a local app path beginning with one slash',
  );

const audienceUnion = z.discriminatedUnion('audience', [
  z.object({ audience: z.literal('ALL') }),
  z.object({ audience: z.literal('FREE') }),
  z.object({ audience: z.literal('PAID') }),
  z.object({ audience: z.literal('GOVERNORATE'), governorate: z.enum(GOVERNORATES) }),
  z.object({
    audience: z.literal('SELECTED'),
    userIds: z
      .array(z.uuid())
      .min(1)
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length),
  }),
]);

export const broadcastPreviewBody = audienceUnion.meta({ id: 'BroadcastPreviewInput' });

const broadcastContent = {
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(500),
  link: safeLink.nullable().default(null),
};

export const createBroadcastBody = z
  .discriminatedUnion('audience', [
    z.object({ id: z.uuid(), ...broadcastContent, audience: z.literal('ALL') }),
    z.object({ id: z.uuid(), ...broadcastContent, audience: z.literal('FREE') }),
    z.object({ id: z.uuid(), ...broadcastContent, audience: z.literal('PAID') }),
    z.object({
      id: z.uuid(),
      ...broadcastContent,
      audience: z.literal('GOVERNORATE'),
      governorate: z.enum(GOVERNORATES),
    }),
    z.object({
      id: z.uuid(),
      ...broadcastContent,
      audience: z.literal('SELECTED'),
      userIds: z
        .array(z.uuid())
        .min(1)
        .max(500)
        .refine((ids) => new Set(ids).size === ids.length),
    }),
  ])
  .meta({ id: 'CreateBroadcast' });

export const broadcastItem = z
  .object({
    id: z.uuid(),
    title: z.string(),
    body: z.string(),
    link: z.string().nullable(),
    audience: z.enum(['ALL', 'FREE', 'PAID', 'GOVERNORATE', 'SELECTED']),
    governorate: z.string().nullable(),
    createdAt: isoDate,
    sentCount: z.number().int().nonnegative(),
    readCount: z.number().int().nonnegative(),
  })
  .meta({ id: 'Broadcast' });

export const broadcastPreviewResponse = z
  .object({ recipients: z.number().int().nonnegative() })
  .meta({ id: 'BroadcastPreview' });

export const broadcastListResponse = z
  .object({ items: z.array(broadcastItem), meta: pageMeta })
  .meta({ id: 'BroadcastList' });

export const broadcastListQuery = pagination;

export type BroadcastAudienceInput = z.output<typeof broadcastPreviewBody>;
export type CreateBroadcastInput = z.output<typeof createBroadcastBody>;
