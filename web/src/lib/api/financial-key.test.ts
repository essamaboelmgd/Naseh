import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearFinancialKeys, setFinancialOwner, withFinancialKey } from './financial-key';

const request = () =>
  new Request('https://example.test/v1/transactions', {
    method: 'POST',
    body: JSON.stringify({ amount: 100 }),
  });

afterEach(() => {
  clearFinancialKeys();
  vi.unstubAllGlobals();
});

describe('financial request keys', () => {
  it('keeps an uncertain key when a retry cannot authenticate', async () => {
    setFinancialOwner('user-one');
    const keys: (string | null)[] = [];
    const send = (req: Request) => {
      keys.push(req.headers.get('Idempotency-Key'));
      return Promise.resolve(new Response('{}', { status: [503, 401, 403, 201][keys.length - 1] }));
    };
    for (let i = 0; i < 4; i++) await withFinancialKey(request(), send);
    expect(keys).toEqual(Array(4).fill(keys[0]));
  });

  it('reuses a key after network and server failures, then rotates after success', async () => {
    setFinancialOwner('user-one');
    const keys: (string | null)[] = [];
    const send = async (req: Request) => {
      keys.push(req.headers.get('Idempotency-Key'));
      expect(await req.text()).toBe('{"amount":100}');
      if (keys.length === 1) throw new TypeError('offline');
      return new Response('{}', { status: keys.length === 2 ? 503 : 201 });
    };
    await expect(withFinancialKey(request(), send)).rejects.toThrow();
    await withFinancialKey(request(), send);
    await withFinancialKey(request(), send);
    await withFinancialKey(request(), send);
    expect(keys[0]).toBeTruthy();
    expect(keys.slice(0, 3)).toEqual([keys[0], keys[0], keys[0]]);
    expect(keys[3]).not.toBe(keys[0]);
  });

  it('restores a pending key after reload only for its owner and clears on logout', async () => {
    const keys: (string | null)[] = [];
    const send = (req: Request) => {
      keys.push(req.headers.get('Idempotency-Key'));
      return Promise.resolve(new Response('{}', { status: 503 }));
    };
    setFinancialOwner('user-one');
    await withFinancialKey(request(), send);
    setFinancialOwner('user-two');
    await withFinancialKey(request(), send);
    setFinancialOwner('user-one');
    await withFinancialKey(request(), send);
    expect(keys[0]).toBe(keys[2]);
    expect(keys[1]).not.toBe(keys[0]);
    clearFinancialKeys();
    setFinancialOwner('user-one');
    await withFinancialKey(request(), send);
    expect(keys[3]).not.toBe(keys[0]);
  });
});
