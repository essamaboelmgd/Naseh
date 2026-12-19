import { webcrypto } from 'node:crypto';
import { expect, it, vi } from 'vitest';

it('restores a pending key in a fresh module for the same user', async () => {
  vi.stubGlobal('crypto', webcrypto);
  try {
    const first = await import('./financial-key');
    first.clearFinancialKeys();
    first.setFinancialOwner('user-one');
    const req = () =>
      new Request('https://example.test/v1/transactions', {
        method: 'POST',
        body: '{"amount":100}',
      });
    let key: string | null = null;
    const send = (request: Request) => {
      const current = request.headers.get('Idempotency-Key');
      if (key === null) key = current;
      else expect(current).toBe(key);
      return Promise.resolve(new Response('{}', { status: 503 }));
    };
    await first.withFinancialKey(req(), send);
    expect(sessionStorage.length).toBeGreaterThan(0);
    vi.resetModules();
    const restarted = await import('./financial-key');
    restarted.setFinancialOwner('user-one');
    await restarted.withFinancialKey(req(), send);
    restarted.clearFinancialKeys();
    expect(sessionStorage.length).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
