import { describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../lib/logger.js';
import { buildGroqForm, createGroqTranscriber, parseGroqText } from './groq-media.js';
import { createMediaReader } from './media-provider.js';

const logger = createLogger({ LOG_LEVEL: 'silent', NODE_ENV: 'test' });
const suggestionJson = JSON.stringify({
  transcript: 'x',
  language: 'ar',
  type: 'EXPENSE',
  amount: '50',
  currency: 'EGP',
  title: 'مواصلات',
  date: null,
  categoryKey: 'transport',
  confidence: 0.8,
});
const gemini = () =>
  Promise.resolve(
    new Response(
      JSON.stringify({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: suggestionJson }] } }],
      }),
    ),
  );
const urlOf = (input: Parameters<typeof fetch>[0]) => (typeof input === 'string' ? input : '');
const groq = () => Promise.resolve(new Response(JSON.stringify({ text: ' دفعت خمسين جنيه ' })));

describe('Groq transcription', () => {
  it('builds the multipart form with Arabic and the default model', () => {
    const form = buildGroqForm(Buffer.from([1, 2]), 'audio/wav', 'whisper-large-v3');
    expect(form.get('model')).toBe('whisper-large-v3');
    expect(form.get('language')).toBe('ar');
    expect(form.get('response_format')).toBe('json');
    expect((form.get('file') as File).name).toBe('voice.wav');
    expect(() => buildGroqForm(Buffer.from([1]), 'audio/aac', 'm')).toThrow();
  });

  it('parses the answer text', () => {
    expect(parseGroqText({ text: '  مرحبا ' })).toBe('مرحبا');
    expect(parseGroqText({})).toBe('');
  });

  it('posts with a bearer key and fails on HTTP errors', async () => {
    const send = vi.fn<typeof fetch>(groq);
    const text = await createGroqTranscriber('gk', 'm', send).transcribe(
      Buffer.from([1]),
      'audio/wav',
    );
    expect(text).toBe('دفعت خمسين جنيه');
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer gk');
    const failing = vi.fn<typeof fetch>(() => Promise.resolve(new Response('x', { status: 401 })));
    await expect(
      createGroqTranscriber('gk', 'm', failing).transcribe(Buffer.from([1]), 'audio/wav'),
    ).rejects.toThrow();
  });
});

describe('provider selection', () => {
  const route = (calls: string[]) =>
    vi.fn<typeof fetch>((input) => {
      const url = urlOf(input);
      calls.push(url.includes('groq') ? 'groq' : 'gemini');
      return url.includes('groq') ? groq() : gemini();
    });

  it('uses Groq for audio and Gemini only for the suggestion', async () => {
    const calls: string[] = [];
    const reader = createMediaReader({ geminiKey: 'g', groqKey: 'q', logger, send: route(calls) });
    const result = await reader.transcribe(Buffer.from([1]), 'audio/wav');
    expect(calls).toEqual(['groq', 'gemini']);
    expect(result.text).toBe('دفعت خمسين جنيه');
    expect(result.suggestion).toMatchObject({ amount: 5000, categoryKey: 'transport' });
  });

  it('uses Gemini audio when there is no Groq key or the format is unsupported', async () => {
    const calls: string[] = [];
    const send = route(calls);
    await createMediaReader({ geminiKey: 'g', logger, send }).transcribe(
      Buffer.from([1]),
      'audio/wav',
    );
    await createMediaReader({ geminiKey: 'g', groqKey: 'q', logger, send }).transcribe(
      Buffer.from([1]),
      'audio/aac',
    );
    expect(calls).toEqual(['gemini', 'gemini']);
  });

  it('returns the bare transcript when only Groq is configured or the suggestion fails', async () => {
    const only = createMediaReader({ groqKey: 'q', logger, send: route([]) });
    expect(only.enabled).toBe(true);
    expect((await only.transcribe(Buffer.from([1]), 'audio/wav')).suggestion.amount).toBeNull();
    const broken = vi.fn<typeof fetch>((input) =>
      urlOf(input).includes('groq') ? groq() : Promise.resolve(new Response('no', { status: 500 })),
    );
    const result = await createMediaReader({
      geminiKey: 'g',
      groqKey: 'q',
      logger,
      send: broken,
    }).transcribe(Buffer.from([1]), 'audio/wav');
    expect(result.text).toBe('دفعت خمسين جنيه');
    expect(result.suggestion.amount).toBeNull();
  });

  it('suggests the transaction with the Groq chat model when Gemini is off', async () => {
    const send = vi.fn<typeof fetch>((input) =>
      urlOf(input).endsWith('/chat/completions')
        ? Promise.resolve(
            new Response(JSON.stringify({ choices: [{ message: { content: suggestionJson } }] })),
          )
        : groq(),
    );
    const result = await createMediaReader({
      groqKey: 'q',
      groqChatModel: 'openai/gpt-oss-120b',
      logger,
      send,
    }).transcribe(Buffer.from([1]), 'audio/wav');
    expect(result.text).toBe('دفعت خمسين جنيه');
    expect(result.suggestion).toMatchObject({ amount: 5000, categoryKey: 'transport' });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('is disabled with no keys', () => {
    expect(createMediaReader({ logger }).enabled).toBe(false);
  });

  it('falls back from Groq 429 to Gemini voice', async () => {
    const calls: string[] = [];
    const send = vi.fn<typeof fetch>((input) => {
      const name = urlOf(input).includes('groq') ? 'groq' : 'gemini';
      calls.push(name);
      return name === 'groq'
        ? Promise.resolve(new Response('rate limited', { status: 429 }))
        : gemini();
    });
    const reader = createMediaReader({ geminiKey: 'g', groqKey: 'q', logger, send });
    await reader.transcribe(Buffer.from([1]), 'audio/wav');
    expect(calls).toEqual(['groq', 'gemini']);
  });

  it('uses the voice order from configuration', async () => {
    const calls: string[] = [];
    await createMediaReader({
      geminiKey: 'g',
      groqKey: 'q',
      voiceOrder: 'gemini,groq',
      logger,
      send: route(calls),
    }).transcribe(Buffer.from([1]), 'audio/wav');
    expect(calls).toEqual(['gemini']);
  });
});
