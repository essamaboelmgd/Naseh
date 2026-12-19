import { afterEach, expect, it, vi } from 'vitest';

const refresh = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));
const adoptCurrencyRevision = vi.hoisted(() => vi.fn());
vi.mock('./session', () => ({
  session: {
    apiUrl: 'https://example.test',
    shouldRefresh: () => false,
    accessToken: () => 'new-token',
    currencyRevision: () => 1,
    adoptCurrencyRevision,
    refresh,
  },
}));

import { fetchWithRefresh } from './client';

afterEach(() => {
  vi.unstubAllGlobals();
  refresh.mockClear();
  adoptCurrencyRevision.mockClear();
});

it('adopts the updated currency when a profile write succeeds after refresh', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response('{}', { status: 401 }))
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ user: { currencyRevision: 2 } }), { status: 200 }),
    );
  vi.stubGlobal('fetch', fetch);
  const result = await fetchWithRefresh('https://example.test/v1/me', {
    method: 'PATCH',
    body: JSON.stringify({ currency: 'USD' }),
  });
  expect(result.status).toBe(200);
  expect(adoptCurrencyRevision).toHaveBeenCalledWith(2);
  expect(refresh).toHaveBeenCalledTimes(2);
});

it('replays the complete body and key after a 401 refresh', async () => {
  const bodies: string[] = [];
  const keys: (string | null)[] = [];
  vi.stubGlobal('fetch', async (req: Request) => {
    bodies.push(await req.text());
    keys.push(req.headers.get('Idempotency-Key'));
    return new Response('{}', { status: bodies.length === 1 ? 401 : 201 });
  });
  const result = await fetchWithRefresh(
    new Request('https://example.test/v1/transactions', {
      method: 'POST',
      body: '{"amount":100}',
      headers: { 'Idempotency-Key': 'test-key-1234567890' },
    }),
  );
  expect(result.status).toBe(201);
  expect(bodies).toEqual(['{"amount":100}', '{"amount":100}']);
  expect(keys).toEqual(['test-key-1234567890', 'test-key-1234567890']);
});

it('refreshes a stale currency session without replaying the financial action', async () => {
  const fetch = vi.fn(() =>
    Promise.resolve(
      new Response(JSON.stringify({ error: { details: { reason: 'STALE_CURRENCY' } } }), {
        status: 409,
      }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  const result = await fetchWithRefresh(
    new Request('https://example.test/v1/goals', {
      method: 'POST',
      body: '{}',
    }),
  );
  expect(result.status).toBe(409);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
});
