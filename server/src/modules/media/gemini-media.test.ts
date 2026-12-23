import { describe, expect, it, vi } from 'vitest';
import {
  buildReceiptRequest,
  buildVoiceRequest,
  createGeminiMediaReader,
  moneyToPiastres,
  parseReceiptReading,
  parseTranscription,
  responseText,
} from './gemini-media.js';

const receiptJson = JSON.stringify({
  merchant: 'كارفور',
  date: '2026-12-10',
  total: '1,250.50',
  currency: 'egp',
  items: [
    { name: 'لبن', quantity: 2, amount: '60' },
    { name: '', quantity: 1, amount: '5' },
  ],
  rawText: 'كارفور\nالاجمالي 1250.50',
  title: 'سوبرماركت',
  categoryKey: 'groceries',
  totalConfidence: 0.97,
  dateConfidence: 0.8,
  merchantConfidence: 0.9,
});

const voiceJson = JSON.stringify({
  transcript: 'دفعت خمسين جنيه مواصلات',
  language: 'ar',
  type: 'EXPENSE',
  amount: '50',
  currency: 'EGP',
  title: 'مواصلات',
  date: null,
  categoryKey: 'transport',
  confidence: 0.9,
});

describe('Gemini media requests', () => {
  it('sends the image inline with a JSON schema and no secrets in the body', () => {
    const request = buildReceiptRequest(Buffer.from([1, 2, 3]), 'image/jpeg');
    expect(request.contents[0]?.parts[1]).toEqual({
      inlineData: { mimeType: 'image/jpeg', data: 'AQID' },
    });
    expect(request.generationConfig.responseMimeType).toBe('application/json');
    expect(JSON.stringify(request)).toContain('groceries');
  });

  it('puts the current date in the voice prompt', () => {
    const request = buildVoiceRequest(
      Buffer.from([9]),
      'audio/wav',
      new Date('2026-12-22T10:00:00Z'),
    );
    expect(JSON.stringify(request)).toContain('Current date: 2026-12-22');
  });
});

describe('Gemini media responses', () => {
  it('parses a receipt into piastres and drops unusable lines', () => {
    const reading = parseReceiptReading(receiptJson);
    expect(reading).toMatchObject({
      merchant: 'كارفور',
      date: '2026-12-10',
      total: 125050,
      currency: 'EGP',
      categoryKey: 'groceries',
      confidence: { total: 0.97 },
    });
    expect(reading.items).toEqual([{ name: 'لبن', quantity: 2, amount: 6000 }]);
  });

  it('nulls implausible values instead of failing', () => {
    const reading = parseReceiptReading(
      JSON.stringify({ total: 'abc', date: '2999-01-01', categoryKey: 'nope', rawText: null }),
    );
    expect(reading).toMatchObject({ total: null, date: null, categoryKey: null, rawText: '' });
  });

  it('parses a transcription with its suggestion', () => {
    expect(parseTranscription(voiceJson)).toEqual({
      text: 'دفعت خمسين جنيه مواصلات',
      language: 'ar',
      suggestion: {
        type: 'EXPENSE',
        amount: 5000,
        currency: 'EGP',
        title: 'مواصلات',
        date: null,
        categoryKey: 'transport',
        confidence: 0.9,
      },
    });
  });

  it('converts money strings strictly', () => {
    expect(moneyToPiastres('12.5')).toBe(1250);
    expect(moneyToPiastres('12,50')).toBe(1250);
    expect(moneyToPiastres('1,250')).toBe(125000);
    expect(moneyToPiastres('1,250.50')).toBe(125050);
    expect(moneyToPiastres('12,5')).toBeNull();
    expect(moneyToPiastres('12,5000')).toBeNull();
    expect(moneyToPiastres('٥٠')).toBe(5000);
    expect(moneyToPiastres('0')).toBeNull();
    expect(moneyToPiastres('1e5')).toBeNull();
    expect(moneyToPiastres(null)).toBeNull();
  });

  it('rejects unfinished candidates', () => {
    expect(() => responseText({ candidates: [{ finishReason: 'MAX_TOKENS' }] })).toThrow();
    expect(
      responseText({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: 'skip', thought: true }, { text: '{}' }] },
          },
        ],
      }),
    ).toBe('{}');
  });
});

describe('Gemini media reader', () => {
  const ok = (text: string) =>
    Promise.resolve(
      new Response(
        JSON.stringify({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }],
        }),
      ),
    );

  it('is disabled without a key', async () => {
    const reader = createGeminiMediaReader(undefined);
    expect(reader.enabled).toBe(false);
    await expect(reader.readReceipt(Buffer.from([1]), 'image/png')).rejects.toMatchObject({
      code: 'MEDIA_UNAVAILABLE',
    });
  });

  it('posts to generateContent with the key header and parses the answer', async () => {
    const send = vi.fn<typeof fetch>(() => ok(receiptJson));
    const reader = createGeminiMediaReader('key', 'model-x', send);
    const reading = await reader.readReceipt(Buffer.from([1]), 'image/png');
    expect(reading.total).toBe(125050);
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url as string).toContain('/models/model-x:generateContent');
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe('key');
  });

  it('fails on a non-OK response', async () => {
    const send = vi.fn<typeof fetch>(() => Promise.resolve(new Response('no', { status: 500 })));
    const reader = createGeminiMediaReader('key', 'm', send);
    await expect(reader.transcribe(Buffer.from([1]), 'audio/wav')).rejects.toThrow();
  });
});
