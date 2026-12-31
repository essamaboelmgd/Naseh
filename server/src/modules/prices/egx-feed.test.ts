import { describe, expect, it } from 'vitest';
import { createEgxDollarFeed, createEgxFeed, egxClose } from './egx-feed.js';

const SESSION = Date.parse('2026-12-30T08:00:00Z') / 1000;
const AFTER_CLOSE = new Date('2026-12-30T13:15:00Z');

type Cells = [
  symbol: string,
  name: string | null,
  close: number | null,
  volume: number | null,
  average: number | null,
  currency: string | null,
  time: number | null,
];

const market =
  (rows: Cells[], totalCount = rows.length, status = 200): typeof fetch =>
  (input) => {
    const url = input instanceof Request ? input.url : String(input);
    const body = url.includes('tradingview')
      ? { totalCount, data: rows.map((d) => ({ s: `EGX:${d[0]}`, d })) }
      : { date: '2026-12-30', usd: { egp: 50 } };
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };

const read = (rows: Cells[], now = AFTER_CLOSE) => createEgxFeed(market(rows), () => now).fetch();

const comi: Cells = ['COMI', 'البنك التجاري الدولي', 127.42, 300_000, 1_900_000, 'EGP', SESSION];

describe('Egyptian Exchange feed', () => {
  it('dates a close at 14:30 in Cairo, winter and summer', () => {
    expect(egxClose(new Date('2026-12-30T08:00:00Z')).toISOString()).toBe(
      '2026-12-30T12:30:00.000Z',
    );
    expect(egxClose(new Date('2026-07-01T07:00:00Z')).toISOString()).toBe(
      '2026-07-01T11:30:00.000Z',
    );
  });

  it('reads the name and the closing price', async () => {
    expect(await read([comi])).toEqual([
      {
        kind: 'STOCK',
        symbol: 'COMI',
        name: 'البنك التجاري الدولي',
        price: 12_742n,
        milliPrice: 12_742_000n,
        asOf: new Date('2026-12-30T12:30:00Z'),
      },
    ]);
  });

  it('keeps the thousandths of a share under a pound', async () => {
    const [quote] = await read([['ARAB', 'بورتو', 0.292, 1e6, 1e8, 'EGP', SESSION]]);
    expect(quote).toMatchObject({ price: 29n, milliPrice: 29_200n });
  });

  it('turns a share quoted in dollars into pounds', async () => {
    const moil: Cells = ['MOIL', 'ماريدايف', 0.685, 1e5, 3e5, 'USD', SESSION];
    const dollars = (now: Date) => createEgxDollarFeed(market([comi, moil]), () => now).fetch();
    const [quote, ...others] = await dollars(AFTER_CLOSE);
    expect(quote).toMatchObject({ symbol: 'MOIL', price: 3_425n, milliPrice: 3_425_000n });
    expect(others).toEqual([]);
    expect((await read([comi, moil])).map((item) => item.symbol)).toEqual(['COMI']);
    // The next day's rate must not rewrite this close.
    expect(await dollars(new Date('2026-12-31T06:00:00Z'))).toEqual([]);
  });

  it('records shares in pounds even when the dollar rate is down', async () => {
    const noRate: typeof fetch = (input, init) =>
      (input instanceof Request ? input.url : input.toString()).includes('tradingview')
        ? market([comi])(input, init)
        : Promise.resolve(new Response('', { status: 500 }));
    expect(await createEgxFeed(noRate, () => AFTER_CLOSE).fetch()).toHaveLength(1);
    await expect(createEgxDollarFeed(noRate, () => AFTER_CLOSE).fetch()).rejects.toThrow(/500/);
  });

  it('never records a price while the session can still move it', async () => {
    expect(await read([comi], new Date('2026-12-30T10:27:00Z'))).toEqual([]);
    expect(await read([comi], new Date('2026-12-30T12:49:00Z'))).toEqual([]);
    expect(await read([comi], new Date('2026-12-30T12:50:00Z'))).toHaveLength(1);
  });

  it('leaves out shares that did not trade, hardly trade, or are not shares', async () => {
    const quotes = await read([
      ['IDLE', 'x', 10, 0, 1e6, 'EGP', SESSION],
      ['THIN', 'x', 10, 500, 900, 'EGP', SESSION],
      ['FIRST', 'x', 10, 50_000, null, 'EGP', SESSION],
      ['EGS659O1C015', 'x', 10, 1e6, 1e6, 'EGP', SESSION],
      ['EGS30AJ1C016-EGP', 'x', 10, 1e6, 1e6, 'EGP', SESSION],
      ['EURO', 'x', 10, 1e6, 1e6, 'EUR', SESSION],
      ['EMPTY', null, null, null, null, null, null],
    ]);
    expect(quotes.map((quote) => quote.symbol)).toEqual(['FIRST']);
  });

  it('fails loudly on an error, a cut list or an empty one', async () => {
    const run = (fetcher: typeof fetch) => createEgxFeed(fetcher, () => AFTER_CLOSE).fetch();
    await expect(run(market([comi], 1, 429))).rejects.toThrow(/429/);
    await expect(run(market([comi], 299))).rejects.toThrow(/1 of 299/);
    await expect(run(market([]))).rejects.toThrow(/0 of 0/);
  });
});
