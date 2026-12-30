import { z } from 'zod';
import { isoDate, pageMeta, pagination } from '../../lib/http/schemas.js';

export const blockKind = z.enum(['PHONE', 'EMAIL', 'IP']);

export const blocksQuery = pagination.extend({
  kind: blockKind.optional(),
  search: z.string().trim().max(100).optional(),
});

export const createBlockBody = z
  .object({
    kind: blockKind,
    value: z.string().trim().min(1).max(254),
    reason: z.string().trim().min(1).max(300),
    expiresAt: isoDate.optional(),
  })
  .meta({ id: 'CreateBlock' });

export const updateBlockBody = createBlockBody.pick({ reason: true }).meta({ id: 'UpdateBlock' });

export const blockUserBody = z
  .object({ reason: z.string().trim().min(1).max(300), includeIp: z.boolean() })
  .meta({ id: 'BlockUser' });

export const blockEntrySchema = z
  .object({
    id: z.uuid(),
    kind: blockKind,
    value: z.string(),
    reason: z.string(),
    createdAt: isoDate,
    expiresAt: isoDate.nullable(),
    creatorName: z.string().nullable(),
  })
  .meta({ id: 'BlockEntry' });

export const blocksResponse = z
  .object({ items: z.array(blockEntrySchema), meta: pageMeta })
  .meta({ id: 'BlockList' });

export const suspendedUserSchema = z
  .object({
    id: z.uuid(),
    name: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    status: z.literal('SUSPENDED'),
  })
  .meta({ id: 'SuspendedUser' });

export const createBlockResponse = z
  .object({ entry: blockEntrySchema, suspendedUser: suspendedUserSchema.nullable() })
  .meta({ id: 'CreateBlockResponse' });

export const blockUserResponse = z
  .object({ entries: z.array(blockEntrySchema), suspendedUser: suspendedUserSchema.nullable() })
  .meta({ id: 'BlockUserResponse' });

export const unblockResponse = z
  .object({ accountStillSuspended: z.boolean() })
  .meta({ id: 'UnblockResponse' });

export type CreateBlockInput = z.output<typeof createBlockBody>;
export type UpdateBlockInput = z.output<typeof updateBlockBody>;
export type BlockUserInput = z.output<typeof blockUserBody>;
