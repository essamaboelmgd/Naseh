import { z } from 'zod';
import { isoDate } from '../../lib/http/schemas.js';
import { COMPONENT_KEYS } from './scoring.js';

const componentSchema = z
  .object({
    key: z.enum(COMPONENT_KEYS),
    weight: z.number().int().describe('Share of the total score; all weights add up to 100'),
    score: z.number().int().nullable().describe('0 to 100; null when there is no data to judge it'),
    status: z.enum(['GOOD', 'FAIR', 'POOR', 'UNKNOWN']),
    value: z.number().nullable().describe('The measured figure, in `unit`'),
    target: z.number().describe('What the user is aiming for, in `unit`'),
    unit: z.enum(['PERCENT', 'MONTHS']),
    reason: z.object({
      code: z.string(),
      text: z.string().describe('One short sentence in the user locale'),
    }),
  })
  .meta({ id: 'HealthComponent' });

export const healthSchema = z
  .object({
    score: z.number().int().nullable().describe('0 to 100; null when nothing can be judged yet'),
    label: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
    labelText: z.string().nullable().describe('The label in the user locale'),
    previousScore: z.number().int().nullable().describe('The score kept from the previous period'),
    delta: z.number().int().nullable().describe('score minus previousScore'),
    period: z.object({ start: isoDate, end: isoDate }),
    components: z.array(componentSchema),
    nextStep: z
      .object({ component: z.enum(COMPONENT_KEYS), message: z.string() })
      .nullable()
      .describe('The weakest part, with advice; only while the score is below 80'),
  })
  .meta({ id: 'HealthScore' });
