import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { amountSchema, currencySchema } from '../../lib/money.js';

const kind = z.enum(['TASK', 'APPOINTMENT']);
const priority = z.enum(['NORMAL', 'IMPORTANT']);
const dueAt = z.iso.datetime({ offset: true });

export const taskSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    kind,
    dueAt: z.union([isoDate, z.null()]),
    priority,
    completed: z.boolean(),
    amount: z.number().int().nullable().describe('Piastres'),
    currency: currencySchema.nullable(),
    reserved: z.boolean(),
    remindAt: z.union([isoDate, z.null()]),
  })
  .meta({ id: 'Task' });

export const taskListResponse = z.object({ items: z.array(taskSchema) }).meta({ id: 'TaskList' });

const fields = {
  title: z.string().trim().min(2).max(80),
  kind,
  dueAt: dueAt.nullable(),
  priority,
  completed: z.boolean(),
  amount: amountSchema.nullable(),
  currency: currencySchema.nullable(),
};

export const createTaskBody = z
  .object({
    ...fields,
    kind: kind.default('TASK'),
    priority: priority.default('NORMAL'),
    completed: z.boolean().default(false),
  })
  .partial({ dueAt: true, amount: true, currency: true });

export const updateTaskBody = z
  .object(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field');

export const reserveTaskBody = z.object({ reserved: z.boolean() });
export const taskReminderBody = z.object({ remindAt: dueAt.nullable() });
