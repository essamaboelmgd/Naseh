import { describe, expect, it, vi } from 'vitest';
import { createAssistantProviderChain } from './provider-chain.js';
import type { AssistantRequest } from './gemini.js';

const request = {
  message: 'How much?',
  now: '2026-12-22T00:00:00.000Z',
  today: '2026-12-22',
  summary: {
    currency: 'EGP',
    from: '',
    to: '',
    income: 0,
    spending: 0,
    net: 0,
    previousSpending: 0,
    availableToday: 0,
    dailyAllowance: 0,
    safeToSpend: 'within the daily allowance',
    topCategories: [],
  },
  history: [],
  accounts: [],
  categories: [],
} as unknown as AssistantRequest;

const groq = (status = 200) =>
  new Response(
    JSON.stringify({ choices: [{ message: { content: '{"reply":"groq","transaction":null}' } }] }),
    { status },
  );
const gemini = () =>
  new Response(
    JSON.stringify({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: '{"reply":"gemini","transaction":null}' }] },
        },
      ],
    }),
  );

describe('assistant provider chain', () => {
  it('uses the primary provider when it succeeds', async () => {
    const send = vi.fn<typeof fetch>(() => Promise.resolve(groq()));
    const chain = createAssistantProviderChain({
      order: 'groq,gemini',
      groqKey: 'g',
      geminiKey: 'm',
      send,
    });
    expect(await chain.ask(request)).toMatchObject({ reply: 'groq' });
    expect(send).toHaveBeenCalledTimes(1);
    const body = JSON.parse(send.mock.calls[0]?.[1]?.body as string) as {
      response_format: unknown;
    };
    expect(body.response_format).toMatchObject({
      type: 'json_schema',
      json_schema: { strict: true },
    });
  });

  it('falls back after 429 and honors configured order', async () => {
    const calls: string[] = [];
    const send = vi.fn<typeof fetch>((url) => {
      const name = (url instanceof URL
        ? url.href
        : url instanceof Request
          ? url.url
          : url
      ).includes('groq')
        ? 'groq'
        : 'gemini';
      calls.push(name);
      return Promise.resolve(name === 'groq' ? groq(429) : gemini());
    });
    const chain = createAssistantProviderChain({
      order: 'groq,gemini',
      groqKey: 'g',
      geminiKey: 'm',
      send,
    });
    expect(await chain.ask(request)).toMatchObject({ reply: 'gemini' });
    expect(calls).toEqual(['groq', 'gemini']);
    calls.length = 0;
    const reversed = createAssistantProviderChain({
      order: 'gemini,groq',
      groqKey: 'g',
      geminiKey: 'm',
      send,
    });
    expect(await reversed.ask(request)).toMatchObject({ reply: 'gemini' });
    expect(calls).toEqual(['gemini']);
  });

  it('tries a provider once more only when the request never connected', async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(groq());
    const chain = createAssistantProviderChain({ order: 'groq', groqKey: 'g', send });
    expect(await chain.ask(request)).toMatchObject({ reply: 'groq' });
    expect(send).toHaveBeenCalledTimes(2);

    const down = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('fetch failed')));
    const offline = createAssistantProviderChain({ order: 'groq', groqKey: 'g', send: down });
    await expect(offline.ask(request)).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
    expect(down).toHaveBeenCalledTimes(2);
  });

  it('is unavailable with no keys', async () => {
    const chain = createAssistantProviderChain({ order: 'groq,gemini' });
    expect(chain.enabled).toBe(false);
    await expect(chain.ask(request)).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
  });
});
