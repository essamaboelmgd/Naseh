import { afterEach, describe, expect, it, vi } from 'vitest';
import { session } from './session';

const locksDescriptor = Object.getOwnPropertyDescriptor(navigator, 'locks');

afterEach(() => {
  vi.unstubAllGlobals();
  if (locksDescriptor) Object.defineProperty(navigator, 'locks', locksDescriptor);
  else Reflect.deleteProperty(navigator, 'locks');
  session.clear();
});

describe('session refresh', () => {
  it('keeps the form currency revision through token refreshes', () => {
    session.signIn({
      accessToken: 'one',
      accessTokenExpiresIn: 120,
      user: { id: 'a', currencyRevision: 2 },
    });
    session.signIn({
      accessToken: 'two',
      accessTokenExpiresIn: 120,
      user: { id: 'a', currencyRevision: 3 },
    });
    expect(session.currencyRevision()).toBe(2);
    session.adoptCurrencyRevision(3);
    expect(session.currencyRevision()).toBe(3);
  });
  it('refreshes near the server-provided expiry and clears the deadline on logout', () => {
    vi.useFakeTimers();
    try {
      session.signIn({ accessToken: 'token', accessTokenExpiresIn: 120 });
      expect(session.shouldRefresh()).toBe(false);
      vi.advanceTimersByTime(91_000);
      expect(session.shouldRefresh()).toBe(true);
      session.clear();
      expect(session.shouldRefresh()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
  it('shares an in-flight refresh and takes a cross-tab lock when available', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ accessToken: 'test-token' }),
    });
    const request = vi.fn((_name: string, callback: () => Promise<boolean>) => callback());
    vi.stubGlobal('fetch', fetch);
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
    const results = await Promise.all([session.refresh(), session.refresh()]);
    expect(results).toEqual([true, true]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(session.accessToken()).toBe('test-token');
  });

  it('falls back to a refresh when locks are unavailable', async () => {
    Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await session.refresh()).toBe(false);
    expect(session.getSnapshot().status).toBe('signed-out');
  });

  it('marks a rejected session after a reload for sign-in', async () => {
    sessionStorage.setItem('naseh.session.active', '1');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    expect(await session.refresh()).toBe(false);
    expect(session.getSnapshot()).toMatchObject({ status: 'signed-out', expired: true });
    expect(sessionStorage.getItem('naseh.session.active')).toBeNull();
  });

  it('keeps the active session during a network outage', async () => {
    session.signIn({ accessToken: 'token', accessTokenExpiresIn: 120, user: { id: 'user-1' } });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    expect(await session.refresh()).toBe(false);
    expect(session.getSnapshot().status).toBe('signed-in');
    expect(session.accessToken()).toBe('token');
  });

  it('does not restore a session after logout during refresh', async () => {
    let finish!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            finish = resolve;
          }),
      ),
    );
    session.signIn({ accessToken: 'old', accessTokenExpiresIn: 120, user: { id: 'user-1' } });
    const pending = session.refresh();
    session.clear();
    finish(
      new Response(
        JSON.stringify({
          accessToken: 'new',
          accessTokenExpiresIn: 120,
          user: { id: 'user-1' },
        }),
        { status: 200 },
      ),
    );
    expect(await pending).toBe(false);
    expect(session.getSnapshot().status).toBe('signed-out');
  });
});
