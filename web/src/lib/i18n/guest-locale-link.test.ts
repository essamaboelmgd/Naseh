import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function openAt(path: string) {
  window.history.replaceState(null, '', path);
  vi.resetModules();
  const { guestLocale } = await import('./guest-locale');
  return guestLocale();
}

describe('guest locale from a link', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('starts in Arabic', async () => {
    expect(await openAt('/')).toBe('ar');
  });

  it('keeps the language of a shared link on the next page', async () => {
    expect(await openAt('/?lang=en')).toBe('en');
    expect(await openAt('/signin')).toBe('en');
  });

  it('lets an Arabic link replace a saved choice', async () => {
    await openAt('/?lang=en');
    expect(await openAt('/?lang=ar')).toBe('ar');
    expect(await openAt('/help')).toBe('ar');
  });

  it('forgets the link once the visitor picks another language', async () => {
    window.history.replaceState(null, '', '/help?lang=en&utm_source=x');
    vi.resetModules();
    const { setGuestLocale } = await import('./guest-locale');

    setGuestLocale('ar');

    expect(window.location.search).toBe('?utm_source=x');
    expect(await openAt(window.location.pathname)).toBe('ar');
  });

  it('ignores an unknown language', async () => {
    expect(await openAt('/?lang=fr')).toBe('ar');
  });
});
