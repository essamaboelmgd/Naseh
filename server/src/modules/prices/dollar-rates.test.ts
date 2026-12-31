import { describe, expect, it } from 'vitest';
import { dollarRates } from './dollar-rates.js';

const NOW = new Date('2026-12-31T09:00:00Z');
const answer = (date: string, usd: Record<string, unknown>) =>
  new Response(JSON.stringify({ date, usd }));

const addresses =
  (live: () => Response, copy: () => Response): typeof fetch =>
  (input) => {
    const url = input instanceof Request ? input.url : input.toString();
    return Promise.resolve(url.includes('pages.dev') ? live() : copy());
  };
const down = () => new Response('', { status: 503 });

describe('dollar rates', () => {
  it('reads the pound and answers null for what is not listed', async () => {
    const live = () => answer('2026-12-31', { egp: 53.8, btc: 0.00002, broken: 0 });
    const rates = await dollarRates(addresses(live, down), NOW);
    expect(rates.egp).toBe(53.8);
    expect(rates.perDollar('btc')).toBe(0.00002);
    expect(rates.perDollar('broken')).toBeNull();
    expect(rates.perDollar('ton')).toBeNull();
  });

  it('uses the copy when the first address is down or stopped updating', async () => {
    const copy = () => answer('2026-12-30', { egp: 50 });
    expect((await dollarRates(addresses(down, copy), NOW)).egp).toBe(50);
    const stopped = () => answer('2026-11-01', { egp: 40 });
    expect((await dollarRates(addresses(stopped, copy), NOW)).egp).toBe(50);
  });

  it('fails, naming each reason, rather than using an old or impossible rate', async () => {
    const stopped = () => answer('2026-11-01', { egp: 40 });
    await expect(dollarRates(addresses(stopped, down), NOW)).rejects.toThrow(/2026-11-01.*503/);
    const zero = () => answer('2026-12-31', { egp: 0 });
    await expect(dollarRates(addresses(zero, zero), NOW)).rejects.toThrow(/no dollar rate/);
  });
});
