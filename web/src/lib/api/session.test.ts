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
});
