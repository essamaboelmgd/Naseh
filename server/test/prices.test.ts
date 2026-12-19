import { describe, expect, it } from 'vitest';
import { addLocalDays, startOfToday } from '../src/lib/period.js';
import { useTestApp } from './harness.js';
import { GOLD_BASE, markets } from './net-worth-helpers.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();

const HOUR = 3_600_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

async function setup() {
  const admin = await signInAsAdmin();
  const user = await signIn('01011112222');
  return { m: markets(http, admin.bearer, user.bearer), admin, user };
}

describe('market price history', () => {
  const path = '/v1/prices/history';

  it('requires authentication and validates kind, symbol and range', async () => {
    const { m } = await setup();
    await http.get(path).query({ kind: 'STOCK', symbol: 'COMI' }).expect(401);
    for (const query of [
      { kind: 'CERTIFICATE', symbol: 'COMI' },
      { kind: 'STOCK', symbol: 'bad symbol' },
      { kind: 'CRYPTO', symbol: 'B' },
      { kind: 'GOLD', symbol: '21' },
      { kind: 'STOCK' },
      { symbol: 'COMI' },
      ...[0, 366, 1.5, 'bad'].map((days) => ({ kind: 'STOCK', symbol: 'COMI', days })),
    ]) {
      await m.auth(http.get(path)).query(query).expect(400);
    }
  });

  it('returns only actual quotes for the instrument and rolling dates, oldest first', async () => {
    const { m } = await setup();
    const older = ago(5 * 24 * HOUR);
    const newer = ago(HOUR);
    await m.price(
      { kind: 'STOCK', symbol: 'COMI', price: 8_401, asOf: newer },
      { kind: 'STOCK', symbol: 'COMI', price: 8_000, asOf: older },
      { kind: 'STOCK', symbol: 'COMI', price: 7_000, asOf: ago(8 * 24 * HOUR) },
      { kind: 'STOCK', symbol: 'TMGH', price: 9_000, asOf: newer },
      { kind: 'CRYPTO', symbol: 'COMI', price: 100_000, asOf: newer },
      { kind: 'STOCK', symbol: 'COMI', price: 9_000, asOf: ago(-HOUR / 60) },
    );
    const { body } = await m
      .auth(http.get(path))
      .query({ kind: 'STOCK', symbol: ' comi ', days: 7 })
      .expect(200);
    expect(body).toMatchObject({
      kind: 'STOCK',
      symbol: 'COMI',
      truncated: false,
      points: [
        { asOf: older, price: 8_000, source: 'manual' },
        { asOf: newer, price: 8_401, source: 'manual' },
      ],
    });
    expect(Date.parse(body.to) - Date.parse(body.from)).toBe(7 * 24 * HOUR);
    const defaultRange = await m
      .auth(http.get(path))
      .query({ kind: 'STOCK', symbol: 'COMI' })
      .expect(200);
    expect(defaultRange.body.points).toHaveLength(3);
    expect(Date.parse(defaultRange.body.to) - Date.parse(defaultRange.body.from)).toBe(
      30 * 24 * HOUR,
    );
  });

  it('returns an empty series for absent or out-of-range quotes without deriving gold points', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'CRYPTO', symbol: 'BTC', price: 319_000_001, asOf: ago(48 * HOUR) },
      { kind: 'GOLD', symbol: '24', price: GOLD_BASE, asOf: ago(HOUR) },
    );
    for (const query of [
      { kind: 'STOCK', symbol: 'COMI' },
      { kind: 'CRYPTO', symbol: 'BTC', days: 1 },
      { kind: 'GOLD', symbol: 'POUND' },
    ]) {
      const { body } = await m.auth(http.get(path)).query(query).expect(200);
      expect(body).toMatchObject({ points: [], truncated: false });
    }
    const crypto = await m
      .auth(http.get(path))
      .query({ kind: 'CRYPTO', symbol: 'btc', days: 365 })
      .expect(200);
    expect(crypto.body.points).toMatchObject([{ price: 319_000_001 }]);
  });

  it('caps dense histories at the latest 1000 quotes and signals truncation', async () => {
    const { m } = await setup();
    const start = Date.now() - HOUR;
    await db.priceQuote.createMany({
      data: Array.from({ length: 1001 }, (_, index) => ({
        kind: 'STOCK',
        symbol: 'COMI',
        price: BigInt(8000 + index),
        asOf: new Date(start + index),
        source: 'manual',
      })),
    });
    const { body } = await m
      .auth(http.get(path))
      .query({ kind: 'STOCK', symbol: 'COMI' })
      .expect(200);
    expect(body.truncated).toBe(true);
    expect(body.points).toHaveLength(1000);
    expect(body.points[0]).toMatchObject({ price: 8001, asOf: new Date(start + 1).toISOString() });
    expect(body.points.at(-1)).toMatchObject({
      price: 9000,
      asOf: new Date(start + 1000).toISOString(),
    });
  });
});

describe('admin price entry', () => {
  it('is only open to admins', async () => {
    const { user } = await setup();
    const body = { prices: [{ kind: 'GOLD', symbol: '24', price: GOLD_BASE }] };
    await http.put('/v1/admin/prices').send(body).expect(401);
    await http.put('/v1/admin/prices').set('Authorization', user.bearer).send(body).expect(403);
    await http.get('/v1/admin/prices').set('Authorization', user.bearer).expect(403);
  });

  it('derives 21 and 18 karat and the pound from one 24 karat base price', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const { body } = await m.auth(http.get('/v1/prices?kind=GOLD')).expect(200);
    const bySymbol = Object.fromEntries(
      body.prices.map((entry: { symbol: string; price: number }) => [entry.symbol, entry.price]),
    );
    expect(bySymbol).toEqual({ '24': 456_000, '21': 399_000, '18': 342_000, POUND: 3_192_000 });
  });

  it('rounds a derived karat price to the piastre', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: 456_001 });
    const { body } = await m.auth(http.get('/v1/prices?kind=GOLD')).expect(200);
    const price = (symbol: string) =>
      (body.prices as { symbol: string; price: number }[]).find((entry) => entry.symbol === symbol)
        ?.price;
    expect(price('21')).toBe(399_001);
    expect(price('18')).toBe(342_001);
  });

  it('lets an explicit pound price override the derived one', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'GOLD', symbol: '24', price: GOLD_BASE },
      { kind: 'GOLD', symbol: 'POUND', price: 3_300_000 },
    );
    const { body } = await m.auth(http.get('/v1/prices?kind=GOLD')).expect(200);
    const pound = body.prices.find((entry: { symbol: string }) => entry.symbol === 'POUND');
    expect(pound.price).toBe(3_300_000);
  });

  it('stores stock and crypto prices with a name', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'STOCK', symbol: 'comi', price: 8_400, name: 'CIB' },
      { kind: 'CRYPTO', symbol: 'btc', price: 319_000_000, name: 'Bitcoin' },
    );
    const { body } = await m.auth(http.get('/v1/prices')).expect(200);
    const stock = body.prices.find((entry: { kind: string }) => entry.kind === 'STOCK');
    expect(stock).toMatchObject({ symbol: 'COMI', name: 'CIB', price: 8_400, source: 'manual' });
    const admin = await m.admin(http.get('/v1/admin/prices')).expect(200);
    expect(admin.body.prices).toHaveLength(2);
  });

  it('rejects bad prices and symbols', async () => {
    const { m } = await setup();
    const reject = (entry: Record<string, unknown>) => m.setPrices(entry as never).expect(400);
    await reject({ kind: 'GOLD', symbol: '24', price: 0 });
    await reject({ kind: 'GOLD', symbol: '24', price: -5 });
    await reject({ kind: 'GOLD', symbol: '24', price: 12.5 });
    await reject({ kind: 'GOLD', symbol: '24', price: 100_000_000_001 });
    await reject({ kind: 'GOLD', symbol: '21', price: 399_000 });
    await reject({ kind: 'STOCK', symbol: 'bad symbol', price: 100 });
    await reject({ kind: 'CRYPTO', symbol: 'B', price: 100 });
    await reject({ kind: 'BONDS', symbol: 'X', price: 100 });
    await m.admin(http.put('/v1/admin/prices')).send({ prices: [] }).expect(400);
  });

  it('refuses a price dated in the future', async () => {
    const { m } = await setup();
    const response = await m
      .setPrices({
        kind: 'GOLD',
        symbol: '24',
        price: GOLD_BASE,
        asOf: new Date(Date.now() + 2 * HOUR).toISOString(),
      })
      .expect(400);
    expect(response.body.error.details.reason).toBe('IN_FUTURE');
  });

  it('writes an audit entry', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const audit = await m.admin(http.get('/v1/admin/audit')).expect(200);
    expect(audit.body.items[0]).toMatchObject({
      action: 'prices.set',
      details: { count: 1, instruments: ['GOLD:24'] },
    });
  });

  it('replaces a price recorded again for the same moment', async () => {
    const { m } = await setup();
    const asOf = ago(HOUR);
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_000, asOf });
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_100, asOf });
    const { body } = await m.auth(http.get('/v1/prices?kind=STOCK')).expect(200);
    expect(body.prices).toHaveLength(1);
    expect(body.prices[0].price).toBe(8_100);
  });
});

describe('price freshness and change', () => {
  it('marks a price stale once it is older than its market allows', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'GOLD', symbol: '24', price: GOLD_BASE, asOf: ago(47 * HOUR) },
      { kind: 'STOCK', symbol: 'OLD', price: 1_000, asOf: ago(97 * HOUR) },
      { kind: 'STOCK', symbol: 'NEW', price: 1_000, asOf: ago(90 * HOUR) },
    );
    const { body } = await m.auth(http.get('/v1/prices')).expect(200);
    const stale = (symbol: string) =>
      (body.prices as { symbol: string; stale: boolean }[]).find((entry) => entry.symbol === symbol)
        ?.stale;
    expect(stale('24')).toBe(false);
    expect(stale('OLD')).toBe(true);
    expect(stale('NEW')).toBe(false);

    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE, asOf: ago(49 * HOUR) });
    const again = await m.auth(http.get('/v1/prices?kind=GOLD')).expect(200);
    expect(again.body.prices.every((entry: { stale: boolean }) => !entry.stale)).toBe(true);
  });

  it('reports the day and week change against earlier prices', async () => {
    const { m } = await setup();
    const yesterday = new Date(startOfToday().getTime() - HOUR).toISOString();
    await m.price(
      { kind: 'STOCK', symbol: 'COMI', price: 8_000, asOf: ago(8 * 24 * HOUR) },
      { kind: 'STOCK', symbol: 'COMI', price: 8_050, asOf: yesterday },
    );
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_400, asOf: new Date().toISOString() });
    const { body } = await m.auth(http.get('/v1/prices?kind=STOCK')).expect(200);
    expect(body.prices[0].dayChange).toEqual({ amount: 350, bp: 435 });
    expect(body.prices[0].weekChange).toEqual({ amount: 400, bp: 500 });
  });

  it('has no day change when nothing was recorded today', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'STOCK', symbol: 'COMI', price: 8_000, asOf: ago(3 * 24 * HOUR) },
      { kind: 'STOCK', symbol: 'COMI', price: 8_100, asOf: ago(2 * 24 * HOUR) },
    );
    const { body } = await m.auth(http.get('/v1/prices?kind=STOCK')).expect(200);
    expect(body.prices[0].dayChange).toBeNull();
    expect(body.prices[0].weekChange).toBeNull();
  });

  it('derives the karat change from the base price change', async () => {
    const { m } = await setup();
    const yesterday = new Date(addLocalDays(startOfToday(), 0).getTime() - HOUR).toISOString();
    await m.price({ kind: 'GOLD', symbol: '24', price: 450_000, asOf: yesterday });
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const { body } = await m.auth(http.get('/v1/prices?kind=GOLD')).expect(200);
    const k21 = body.prices.find((entry: { symbol: string }) => entry.symbol === '21');
    expect(k21.dayChange.amount).toBe(399_000 - 393_750);
  });
});

describe('price alerts', () => {
  const create = (m: ReturnType<typeof markets>, body: Record<string, unknown>) =>
    m.auth(http.post('/v1/price-alerts')).send(body);

  it('creates, lists, pauses and deletes an alert', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const made = await create(m, {
      kind: 'GOLD',
      symbol: '21',
      direction: 'BELOW',
      target: 390_000,
    }).expect(201);
    expect(made.body).toMatchObject({
      status: 'ACTIVE',
      currentPrice: 399_000,
      enabled: true,
      triggeredAt: null,
    });
    const paused = await m
      .auth(http.patch(`/v1/price-alerts/${made.body.id}`))
      .send({ enabled: false })
      .expect(200);
    expect(paused.body.status).toBe('PAUSED');
    const list = await m.auth(http.get('/v1/price-alerts')).expect(200);
    expect(list.body.alerts).toHaveLength(1);
    await m.auth(http.delete(`/v1/price-alerts/${made.body.id}`)).expect(204);
    expect((await m.auth(http.get('/v1/price-alerts')).expect(200)).body.alerts).toHaveLength(0);
  });

  it('fires once when a price update crosses the target and records an event', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const below = await create(m, {
      kind: 'GOLD',
      symbol: '21',
      direction: 'BELOW',
      target: 390_000,
    }).expect(201);
    const above = await create(m, {
      kind: 'GOLD',
      symbol: '21',
      direction: 'ABOVE',
      target: 420_000,
    }).expect(201);

    expect((await m.price({ kind: 'GOLD', symbol: '24', price: 452_000 })).alertsTriggered).toBe(0);
    const fired = await m.price({ kind: 'GOLD', symbol: '24', price: 440_000 });
    expect(fired.alertsTriggered).toBe(1);
    expect((await m.price({ kind: 'GOLD', symbol: '24', price: 430_000 })).alertsTriggered).toBe(0);

    const list = await m.auth(http.get('/v1/price-alerts')).expect(200);
    const byId = new Map<string, Record<string, unknown>>(
      list.body.alerts.map((alert: { id: string }) => [alert.id, alert]),
    );
    expect(byId.get(below.body.id)).toMatchObject({
      status: 'TRIGGERED',
      triggeredPrice: 385_000,
    });
    expect(byId.get(above.body.id)).toMatchObject({ status: 'ACTIVE' });

    const events = await m.auth(http.get('/v1/price-alerts/events')).expect(200);
    expect(events.body.events).toHaveLength(1);
    expect(events.body.events[0]).toMatchObject({
      alertId: below.body.id,
      kind: 'GOLD',
      symbol: '21',
      direction: 'BELOW',
      target: 390_000,
      price: 385_000,
    });
  });

  it('fires on a stock price and on an exact match', async () => {
    const { m } = await setup();
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_400 });
    await create(m, { kind: 'STOCK', symbol: 'comi', direction: 'BELOW', target: 7_800 }).expect(
      201,
    );
    expect((await m.price({ kind: 'STOCK', symbol: 'COMI', price: 7_800 })).alertsTriggered).toBe(
      1,
    );
  });

  it('does not fire for another instrument', async () => {
    const { m } = await setup();
    await create(m, { kind: 'STOCK', symbol: 'COMI', direction: 'ABOVE', target: 8_000 }).expect(
      201,
    );
    expect((await m.price({ kind: 'STOCK', symbol: 'TMGH', price: 9_000 })).alertsTriggered).toBe(
      0,
    );
    expect((await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE })).alertsTriggered).toBe(
      0,
    );
  });

  it('refuses a target the price has already passed', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const response = await create(m, {
      kind: 'GOLD',
      symbol: '21',
      direction: 'BELOW',
      target: 400_000,
    }).expect(400);
    expect(response.body.error.details).toMatchObject({
      reason: 'ALREADY_MET',
      currentPrice: 399_000,
    });
  });

  it('accepts an alert before the first price exists', async () => {
    const { m } = await setup();
    await create(m, {
      kind: 'CRYPTO',
      symbol: 'BTC',
      direction: 'ABOVE',
      target: 400_000_000,
    }).expect(201);
  });

  it('re-arms a fired alert when it is switched on again', async () => {
    const { m } = await setup();
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_400 });
    const alert = await create(m, {
      kind: 'STOCK',
      symbol: 'COMI',
      direction: 'BELOW',
      target: 8_000,
    }).expect(201);
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 7_900 });
    const stuck = await m
      .auth(http.patch(`/v1/price-alerts/${alert.body.id}`))
      .send({ enabled: true })
      .expect(400);
    expect(stuck.body.error.details.reason).toBe('ALREADY_MET');

    const moved = await m
      .auth(http.patch(`/v1/price-alerts/${alert.body.id}`))
      .send({ target: 7_500 })
      .expect(200);
    expect(moved.body).toMatchObject({ status: 'ACTIVE', triggeredAt: null, target: 7_500 });
    expect((await m.price({ kind: 'STOCK', symbol: 'COMI', price: 7_400 })).alertsTriggered).toBe(
      1,
    );
  });

  it('does not touch a paused alert', async () => {
    const { m } = await setup();
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_400 });
    const alert = await create(m, {
      kind: 'STOCK',
      symbol: 'COMI',
      direction: 'BELOW',
      target: 8_000,
    }).expect(201);
    await m
      .auth(http.patch(`/v1/price-alerts/${alert.body.id}`))
      .send({ enabled: false })
      .expect(200);
    expect((await m.price({ kind: 'STOCK', symbol: 'COMI', price: 7_000 })).alertsTriggered).toBe(
      0,
    );
  });

  it('validates input', async () => {
    const { m } = await setup();
    await create(m, { kind: 'GOLD', symbol: '22', direction: 'BELOW', target: 100 }).expect(400);
    await create(m, { kind: 'STOCK', symbol: 'COMI', direction: 'SIDEWAYS', target: 100 }).expect(
      400,
    );
    await create(m, { kind: 'STOCK', symbol: 'COMI', direction: 'BELOW', target: 0 }).expect(400);
    await create(m, { kind: 'STOCK', symbol: 'COMI', direction: 'BELOW', target: -1 }).expect(400);
    await create(m, {
      kind: 'STOCK',
      symbol: 'COMI',
      direction: 'BELOW',
      target: 100_000_000_001,
    }).expect(400);
    await http.post('/v1/price-alerts').send({}).expect(401);
  });

  it('keeps one user’s alerts from another', async () => {
    const { m } = await setup();
    const alert = await create(m, {
      kind: 'STOCK',
      symbol: 'COMI',
      direction: 'ABOVE',
      target: 9_000,
    }).expect(201);
    const other = await signIn('01033334444');
    const theirs = markets(http, '', other.bearer);
    await theirs
      .auth(http.patch(`/v1/price-alerts/${alert.body.id}`))
      .send({ enabled: false })
      .expect(404);
    await theirs.auth(http.delete(`/v1/price-alerts/${alert.body.id}`)).expect(404);
    expect((await theirs.auth(http.get('/v1/price-alerts')).expect(200)).body.alerts).toEqual([]);
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 9_500 });
    expect(
      (await theirs.auth(http.get('/v1/price-alerts/events')).expect(200)).body.events,
    ).toEqual([]);
  });

  it('caps the number of alerts per user', async () => {
    const { m } = await setup();
    for (let index = 0; index < 20; index += 1) {
      await create(m, {
        kind: 'STOCK',
        symbol: 'COMI',
        direction: 'ABOVE',
        target: 9_000 + index,
      }).expect(201);
    }
    const response = await create(m, {
      kind: 'STOCK',
      symbol: 'COMI',
      direction: 'ABOVE',
      target: 10_000,
    }).expect(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });
});
