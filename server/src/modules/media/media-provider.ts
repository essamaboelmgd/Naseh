import type { Logger } from '../../lib/logger.js';
import { providerOrder } from '../assistant/provider-chain.js';
import { createGeminiMediaReader } from './gemini-media.js';
import { createGroqTranscriber, groqSupports } from './groq-media.js';
import { createGroqSuggester } from './groq-suggest.js';
import { createGroqVisionReader } from './groq-vision.js';
import type { MediaReader, Transcription } from './media-reader.js';

interface ProviderConfig {
  geminiKey?: string;
  geminiModel?: string;
  groqKey?: string;
  groqModel?: string;
  groqChatModel?: string;
  groqVisionModel?: string;
  voiceOrder?: string;
  receiptOrder?: string;
  logger: Logger;
  send?: typeof fetch;
}

const EMPTY_SUGGESTION: Transcription['suggestion'] = {
  type: null,
  amount: null,
  currency: null,
  title: null,
  date: null,
  categoryKey: null,
  confidence: 0,
};

export function createMediaReader(config: ProviderConfig): MediaReader {
  const gemini = createGeminiMediaReader(config.geminiKey, config.geminiModel, config.send);
  const groq = config.groqKey
    ? createGroqTranscriber(config.groqKey, config.groqModel, config.send)
    : null;
  const suggester = gemini.enabled
    ? gemini
    : config.groqKey && config.groqChatModel
      ? createGroqSuggester(config.groqKey, config.groqChatModel, config.send)
      : null;
  const vision =
    config.groqKey && config.groqVisionModel
      ? createGroqVisionReader(config.groqKey, config.groqVisionModel, config.send)
      : null;
  const receipt = providerOrder(config.receiptOrder ?? 'gemini,groq').flatMap((name) =>
    name === 'gemini' && gemini.enabled
      ? [
          (image: Buffer, mime: Parameters<MediaReader['readReceipt']>[1]) =>
            gemini.readReceipt(image, mime),
        ]
      : name === 'groq' && vision
        ? [
            (image: Buffer, mime: Parameters<MediaReader['readReceipt']>[1]) =>
              vision.readReceipt(image, mime),
          ]
        : [],
  );
  const voice = providerOrder(config.voiceOrder ?? 'groq,gemini').flatMap((name) =>
    name === 'groq' && groq
      ? [
          async (audio: Buffer, mime: Parameters<MediaReader['transcribe']>[1]) => {
            if (!groqSupports(mime)) throw new Error('Unsupported Groq audio format');
            const text = await groq.transcribe(audio, mime);
            if (!text || !suggester) return { text, language: 'ar', suggestion: EMPTY_SUGGESTION };
            try {
              return { text, language: 'ar', suggestion: await suggester.suggestFromText(text) };
            } catch {
              config.logger.warn('transcript suggestion failed');
              return { text, language: 'ar', suggestion: EMPTY_SUGGESTION };
            }
          },
        ]
      : name === 'gemini' && gemini.enabled
        ? [
            (audio: Buffer, mime: Parameters<MediaReader['transcribe']>[1]) =>
              gemini.transcribe(audio, mime),
          ]
        : [],
  );

  return {
    enabled: receipt.length > 0 || voice.length > 0,
    async readReceipt(image, mime) {
      for (const read of receipt) {
        try {
          return await read(image, mime);
        } catch {
          /* Try the next reader. */
        }
      }
      throw new Error('Receipt reading unavailable');
    },
    async transcribe(audio, mime) {
      for (const read of voice) {
        try {
          return await read(audio, mime);
        } catch {
          /* Try the next reader. */
        }
      }
      throw new Error('Voice reading unavailable');
    },
  };
}
