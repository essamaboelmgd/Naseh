import { afterEach, expect, it, vi } from 'vitest';
import { fetchWithRefresh, session } from './client';

const forbidden = (code: string) =>
  new Response(JSON.stringify({ error: { code } }), { status: 403 });

afterEach(() => {
  vi.unstubAllGlobals();
  session.clear();
});

function requestAs(token: string) {
  return fetchWithRefresh('http://localhost/v1/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

it('signs a suspended account out and says why', async () => {
  session.signIn({ accessToken: 'token', accessTokenExpiresIn: 900, user: { id: 'a' } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(forbidden('ACCOUNT_SUSPENDED')));
  expect((await requestAs('token')).status).toBe(403);
  expect(session.getSnapshot()).toMatchObject({ status: 'signed-out', suspended: true });
});

it('signs out when the account is suspended between the refresh and the retry', async () => {
  session.signIn({ accessToken: 'old', accessTokenExpiresIn: 900, user: { id: 'a' } });
  const renewed = { accessToken: 'new', accessTokenExpiresIn: 900, user: { id: 'a' } };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(renewed), { status: 200 }))
      .mockResolvedValueOnce(forbidden('ACCOUNT_SUSPENDED')),
  );
  await requestAs('old');
  expect(session.getSnapshot()).toMatchObject({ status: 'signed-out', suspended: true });
});

it('keeps the session on any other refusal or on a request of an older session', async () => {
  session.signIn({ accessToken: 'token', accessTokenExpiresIn: 900, user: { id: 'a' } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(forbidden('FORBIDDEN')));
  await requestAs('token');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(forbidden('ACCOUNT_SUSPENDED')));
  await requestAs('older');
  expect(session.getSnapshot().status).toBe('signed-in');
});
