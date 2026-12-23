import { z } from 'zod';
import { amountSchema, currencySchema } from '../../lib/money.js';
import { receiptPreviewResult } from '../capture/capture.schemas.js';
import { AUDIO_MIMES, IMAGE_MIMES } from './media-reader.js';

export const MAX_IMAGE_BASE64 = Math.ceil((6 * 1024 * 1024) / 3) * 4;
export const MAX_AUDIO_BASE64 = Math.ceil((3 * 1024 * 1024) / 3) * 4;

export const receiptMediaBody = z
  .object({
    base64: z.string().min(1).max(MAX_IMAGE_BASE64),
    mime: z.enum(IMAGE_MIMES),
  })
  .strict()
  .meta({ id: 'MediaReceiptInput' });

export const voiceMediaBody = z
  .object({
    base64: z.string().min(1).max(MAX_AUDIO_BASE64),
    mime: z.enum(AUDIO_MIMES),
  })
  .strict()
  .meta({ id: 'MediaVoiceInput' });

const confidence = z.number().min(0).max(1);

export const receiptMediaResult = receiptPreviewResult
  .extend({
    items: z.array(
      z.object({
        name: z.string(),
        quantity: z.number().nullable(),
        amount: amountSchema.nullable(),
      }),
    ),
    rawText: z.string(),
    title: z.string().nullable(),
    categoryKey: z.string().nullable(),
  })
  .meta({ id: 'MediaReceiptResult' });

export const voiceMediaResult = z
  .object({
    transcript: z.string(),
    language: z.string(),
    suggestion: z.object({
      type: z.enum(['EXPENSE', 'INCOME']).nullable(),
      total: z.object({ amount: amountSchema, confidence }).nullable(),
      date: z.object({ date: z.string(), confidence }).nullable(),
      merchant: z
        .object({ name: z.string(), confidence })
        .nullable()
        .describe('The short description of the transaction'),
      currency: z.object({ code: currencySchema, confidence }),
      categoryKey: z.string().nullable(),
    }),
  })
  .meta({ id: 'MediaVoiceResult' });
