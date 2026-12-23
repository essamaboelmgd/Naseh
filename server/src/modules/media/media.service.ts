import { AppError } from '../../lib/errors.js';
import type { Logger } from '../../lib/logger.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { suggestFromReceipt } from '../capture/receipt.js';
import type { MediaReader } from './media-reader.js';
import {
  MAX_AUDIO_BYTES,
  MAX_AUDIO_SECONDS,
  MAX_IMAGE_BYTES,
  decodeBase64,
  sniffAudio,
  sniffImage,
  wavSeconds,
} from './sniff.js';

interface Deps {
  reader: MediaReader;
  subscriptions: SubscriptionService;
  logger: Logger;
}

const DEFAULT_CURRENCY = { code: 'EGP', confidence: 0.5 };

export function createMediaService({ reader, subscriptions, logger }: Deps) {
  function requireReader() {
    if (!reader.enabled) throw new AppError('MEDIA_UNAVAILABLE', 'Reading is unavailable');
  }

  async function guarded<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.warn({ err: error instanceof Error ? error.name : 'unknown' }, 'media read failed');
      throw new AppError('MEDIA_UNAVAILABLE', 'Reading is unavailable');
    }
  }

  async function receipt(userId: string, input: { base64: string; mime: string }) {
    const image = decodeBase64(input.base64, MAX_IMAGE_BYTES, 'Image');
    const mime = sniffImage(image);
    if (!mime || mime !== input.mime)
      throw new AppError('VALIDATION_FAILED', 'Send a JPEG, PNG or WebP image');
    requireReader();
    const { limits } = await subscriptions.current(userId);
    if (!limits.receiptScan)
      throw new AppError('PLAN_LIMIT_REACHED', 'Your plan does not include receipt scanning', {
        feature: 'receiptScan',
      });
    const reading = await guarded(() => reader.readReceipt(image, mime));
    const fallback = reading.rawText ? suggestFromReceipt(reading.rawText) : null;
    const total = reading.total
      ? { amount: reading.total, confidence: reading.confidence.total }
      : (fallback?.total ?? null);
    const date = reading.date
      ? { date: reading.date, confidence: reading.confidence.date }
      : (fallback?.date ?? null);
    const merchant = reading.merchant
      ? { name: reading.merchant, confidence: reading.confidence.merchant }
      : (fallback?.merchant ?? null);
    const currency = reading.currency
      ? { code: reading.currency, confidence: 0.9 }
      : (fallback?.currency ?? DEFAULT_CURRENCY);
    return {
      total,
      date,
      merchant,
      currency,
      items: reading.items,
      rawText: reading.rawText,
      title: reading.title,
      categoryKey: reading.categoryKey,
    };
  }

  async function voice(userId: string, input: { base64: string; mime: string }) {
    const audio = decodeBase64(input.base64, MAX_AUDIO_BYTES, 'Audio');
    const mime = sniffAudio(audio);
    if (!mime || mime !== input.mime)
      throw new AppError('VALIDATION_FAILED', 'Send a WAV, M4A, AAC, OGG or WebM recording');
    if (mime === 'audio/wav') {
      const seconds = wavSeconds(audio);
      if (seconds !== null && seconds > MAX_AUDIO_SECONDS)
        throw new AppError(
          'VALIDATION_FAILED',
          `Recordings are limited to ${MAX_AUDIO_SECONDS} seconds`,
        );
    }
    requireReader();
    const { limits } = await subscriptions.current(userId);
    if (!limits.receiptScan)
      throw new AppError('PLAN_LIMIT_REACHED', 'Your plan does not include voice reading', {
        feature: 'voiceScan',
      });
    const result = await guarded(() => reader.transcribe(audio, mime));
    const { suggestion } = result;
    return {
      transcript: result.text,
      language: result.language,
      suggestion: {
        type: suggestion.type,
        total: suggestion.amount
          ? { amount: suggestion.amount, confidence: suggestion.confidence }
          : null,
        date: suggestion.date ? { date: suggestion.date, confidence: suggestion.confidence } : null,
        merchant: suggestion.title
          ? { name: suggestion.title, confidence: suggestion.confidence }
          : null,
        currency: suggestion.currency
          ? { code: suggestion.currency, confidence: 0.9 }
          : DEFAULT_CURRENCY,
        categoryKey: suggestion.categoryKey,
      },
    };
  }

  return { receipt, voice };
}

export type MediaService = ReturnType<typeof createMediaService>;
