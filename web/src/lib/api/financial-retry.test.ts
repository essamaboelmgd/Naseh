import { afterEach, expect, it, vi } from 'vitest';

vi.mock('./session', () => ({
  session: {
    apiUrl: 'https://example.test',
    shouldRefresh: () => false,
    accessToken: () => 'new-token',
    refresh: () => Promise.resolve(true),
  },
}));

import { fetchWithRefresh } from './client';

afterEach(() => vi.unstubAllGlobals());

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
