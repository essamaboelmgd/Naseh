import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  addLocalMonths,
  dateKey,
  daysBetween,
  localDate,
  startOfToday,
} from '../src/lib/period.js';
import { interestForDays } from '../src/modules/holdings/certificates.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';
import { GOLD_BASE, markets, type Json } from './net-worth-helpers.js';

const { http, signIn, signInAsAdmin } = useTestApp();

const HOUR = 3_600_000;
const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));

async function setup(phone = '01011112222') {
  const admin = await signInAsAdmin();
  const user = await signIn(phone);
  return { m: markets(http, admin.bearer, user.bearer), user, f: finance(http, user.bearer) };
}

type Market = ReturnType<typeof markets>;

const gold = (extra: Record<string, unknown> = {}) => ({
  kind: 'GOLD',
  karat: 21,
  quantity: '30',
  totalCost: 10_000_000,
  ...extra,
});

const stock = (extra: Record<string, unknown> = {}) => ({
  kind: 'STOCK',
  symbol: 'COMI',
  quantity: '40',
  averageCost: 7_200,
  ...extra,
});

const certificate = (extra: Record<string, unknown> = {}) => ({
  kind: 'CERTIFICATE',
  name: 'شهادة الأهلي 27%',
  principal: 5_000_000,
  annualRateBp: 2700,
  startDate: inDays(-47),
  endDate: inDays(318),
  payoutFrequency: 'MONTHLY',
  ...extra,
});

describe('gold holdings', () => {
  it('values grams at the derived karat price and reports profit', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const holding = await m.holding(gold());
    expect(holding).toMatchObject({
      kind: 'GOLD',
      karat: 21,
      goldForm: 'GRAMS',
      unit: 'GRAM',
      quantity: '30',
      costBasis: 10_000_000,
      averageCost: 333_333,
      unitPrice: 399_000,
      value: 11_970_000,
      valueSource: 'PRICE',
      priceStatus: 'FRESH',
      profit: 1_970_000,
      profitBp: 1970,
    });
  });

  it('accepts decimals up to three places for grams and rounds the cost per gram', async () => {
    const { m } = await setup();
    const holding = await m.holding(
      gold({ quantity: '2.5', averageCost: 333_333, totalCost: undefined }),
    );
    expect(holding.quantity).toBe('2.5');
    expect(holding.costBasis).toBe(833_333);
    await m.addHolding(gold({ quantity: '2.5555' })).expect(400);
  });

  it('values a gold pound as 8 grams of 21 karat unless a pound price is set', async () => {
    const { m } = await setup();
    await m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    const pound = await m.holding({
      kind: 'GOLD',
      goldForm: 'POUND',
      quantity: '2',
      totalCost: 6_000_000,
    });
    expect(pound).toMatchObject({
      unit: 'POUND',
      karat: 21,
      unitPrice: 3_192_000,
      value: 6_384_000,
    });
    await m.price({ kind: 'GOLD', symbol: 'POUND', price: 3_300_000 });
    const after = await m.auth(http.get(`/v1/holdings/${pound.id}`)).expect(200);
    expect(after.body.holding.value).toBe(6_600_000);
  });

  it('needs a karat for grams and refuses another karat on a pound', async () => {
    const { m } = await setup();
    await m.addHolding({ kind: 'GOLD', quantity: '5', totalCost: 100 }).expect(400);
    await m.addHolding(gold({ karat: 22 })).expect(400);
    await m
      .addHolding({ kind: 'GOLD', goldForm: 'POUND', karat: 24, quantity: '1', totalCost: 100 })
      .expect(400);
    await m
      .addHolding({ kind: 'GOLD', goldForm: 'POUND', quantity: '1.5', totalCost: 100 })
      .expect(201);
    await m
      .addHolding({ kind: 'GOLD', goldForm: 'POUND', quantity: '1.555', totalCost: 100 })
      .expect(400);
  });

  it('falls back to the cost and says the price is missing', async () => {
    const { m } = await setup();
    const holding = await m.holding(gold());
    expect(holding).toMatchObject({
      unitPrice: null,
      value: 10_000_000,
      valueSource: 'COST',
      priceStatus: 'MISSING',
      profit: null,
    });
  });

  it('flags a stale price but still values with it', async () => {
    const { m } = await setup();
    await m.price({
      kind: 'GOLD',
      symbol: '24',
      price: GOLD_BASE,
      asOf: new Date(Date.now() - 60 * HOUR).toISOString(),
    });
    const holding = await m.holding(gold());
    expect(holding).toMatchObject({
      priceStatus: 'STALE',
      valueSource: 'PRICE',
      value: 11_970_000,
    });
  });
});

describe('quantity and money validation', () => {
  it('rejects zero, negative, malformed and oversized quantities', async () => {
    const { m } = await setup();
    for (const quantity of ['0', '-1', 'abc', '', '1e3', '1.5.2', '99999999999', '0.0']) {
      await m.addHolding(stock({ quantity })).expect(400);
    }
    await m.addHolding(stock({ quantity: 5 })).expect(400);
  });

  it('keeps shares whole and coins to eight decimals', async () => {
    const { m } = await setup();
    await m.addHolding(stock({ quantity: '1.5' })).expect(400);
    await m
      .addHolding({ kind: 'CRYPTO', symbol: 'BTC', quantity: '0.123456789', totalCost: 100 })
      .expect(400);
    const coin = await m.holding({
      kind: 'CRYPTO',
      symbol: 'btc',
      quantity: '0.0042',
      totalCost: 1_340_000,
    });
    expect(coin).toMatchObject({ symbol: 'BTC', quantity: '0.0042', unit: 'COIN' });
  });

  it('rejects bad costs', async () => {
    const { m } = await setup();
    await m.addHolding(stock({ averageCost: 0 })).expect(400);
    await m.addHolding(stock({ averageCost: -5 })).expect(400);
    await m.addHolding(stock({ averageCost: 1.5 })).expect(400);
    await m.addHolding(stock({ averageCost: 1_000_000_000_001 })).expect(400);
    await m.addHolding(stock({ averageCost: undefined })).expect(400);
    await m.addHolding(stock({ totalCost: 1_000 })).expect(400);
    await m.addHolding(stock({ averageCost: undefined, totalCost: -1 })).expect(400);
    await m.addHolding(stock({ symbol: 'not valid' })).expect(400);
    await m.addHolding({ kind: 'BONDS' }).expect(400);
    await http.post('/v1/holdings').send({}).expect(401);
  });

  it('allows a zero total cost for a gift', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock({ averageCost: undefined, totalCost: 0 }));
    expect(holding).toMatchObject({ costBasis: 0, averageCost: 0, profitBp: null });
  });

  it('works out the total cost from an average per share, rounded to the piastre', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock({ quantity: '3', averageCost: 3_333 }));
    expect(holding.costBasis).toBe(9_999);
    const coin = await m.holding({
      kind: 'CRYPTO',
      symbol: 'ETH',
      quantity: '0.3333',
      averageCost: 10_001,
    });
    expect(coin.costBasis).toBe(3_333);
  });
});

describe('stocks', () => {
  it('values shares, shows day change and the market name', async () => {
    const { m } = await setup();
    const yesterday = new Date(startOfToday().getTime() - HOUR).toISOString();
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_000, asOf: yesterday, name: 'CIB' });
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 8_400, name: 'CIB' });
    const holding = await m.holding(stock());
    expect(holding).toMatchObject({
      name: 'CIB',
      quantity: '40',
      averageCost: 7_200,
      costBasis: 288_000,
      unitPrice: 8_400,
      value: 336_000,
      profit: 48_000,
      profitBp: 1667,
      dayChangeAmount: 16_000,
      dayChangeBp: 500,
    });
  });

  it('shows a loss as a negative profit', async () => {
    const { m } = await setup();
    await m.price({ kind: 'STOCK', symbol: 'TMGH', price: 6_025 });
    const holding = await m.holding(
      stock({ symbol: 'TMGH', quantity: '150', averageCost: 6_080, name: 'طلعت مصطفى' }),
    );
    expect(holding).toMatchObject({
      name: 'طلعت مصطفى',
      value: 903_750,
      profit: -8_250,
      profitBp: -90,
    });
  });
});

describe('buying and selling', () => {
  async function owned(m: Market): Promise<Json> {
    await m.price({ kind: 'STOCK', symbol: 'COMI', price: 15_000 });
    return m.holding(stock({ quantity: '10', averageCost: 10_000 }));
  }
  const trade = (m: Market, id: string, action: 'buy' | 'sell', body: Record<string, unknown>) =>
    m.auth(http.post(`/v1/holdings/${id}/${action}`)).send(body);

  it('adds to the quantity and moves the average cost', async () => {
    const { m } = await setup();
    const holding = await owned(m);
    const { body } = await trade(m, holding.id, 'buy', { quantity: '5', unitPrice: 13_000 }).expect(
      201,
    );
    expect(body.holding).toMatchObject({
      quantity: '15',
      costBasis: 165_000,
      averageCost: 11_000,
    });
    expect(body.trades).toHaveLength(2);
    expect(body.trades[0]).toMatchObject({
      type: 'BUY',
      quantity: '5',
      amount: 65_000,
      unitPrice: 13_000,
    });
  });

  it('records the profit of a partial sale from the average cost', async () => {
    const { m } = await setup();
    const holding = await owned(m);
    await trade(m, holding.id, 'buy', { quantity: '5', totalAmount: 65_000 }).expect(201);
    const { body } = await trade(m, holding.id, 'sell', {
      quantity: '5',
      unitPrice: 15_000,
    }).expect(201);
    expect(body.holding).toMatchObject({
      quantity: '10',
      costBasis: 110_000,
      averageCost: 11_000,
      realizedProfit: 20_000,
      closed: false,
    });
    expect(body.trades[0]).toMatchObject({ type: 'SELL', amount: 75_000, realizedProfit: 20_000 });
  });

  it('rounds the cost of the units sold to the piastre', async () => {
    const { m } = await setup();
    const holding = await m.holding(
      stock({ quantity: '3', averageCost: undefined, totalCost: 10_001 }),
    );
    const { body } = await trade(m, holding.id, 'sell', {
      quantity: '1',
      totalAmount: 4_000,
    }).expect(201);
    expect(body.trades[0].realizedProfit).toBe(4_000 - 3_334);
    expect(body.holding.costBasis).toBe(10_001 - 3_334);
  });

  it('closes the holding when everything is sold and frees the quota slot', async () => {
    const { m } = await setup();
    const holding = await owned(m);
    const { body } = await trade(m, holding.id, 'sell', {
      quantity: '10',
      unitPrice: 12_000,
    }).expect(201);
    expect(body.holding).toMatchObject({
      closed: true,
      value: 0,
      realizedProfit: 20_000,
      costBasis: 0,
    });
    expect((await m.auth(http.get('/v1/holdings')).expect(200)).body.holdings).toHaveLength(0);
    const all = await m.auth(http.get('/v1/holdings?includeClosed=true')).expect(200);
    expect(all.body.holdings).toHaveLength(1);
    await trade(m, holding.id, 'buy', { quantity: '1', unitPrice: 100 }).expect(409);
    await trade(m, holding.id, 'sell', { quantity: '1', unitPrice: 100 }).expect(409);
  });

  it('refuses to sell more than is held or to trade with bad numbers', async () => {
    const { m } = await setup();
    const holding = await owned(m);
    const tooMuch = await trade(m, holding.id, 'sell', { quantity: '11', unitPrice: 100 }).expect(
      400,
    );
    expect(tooMuch.body.error.details.reason).toBe('EXCEEDS_HELD');
    await trade(m, holding.id, 'buy', { quantity: '0', unitPrice: 100 }).expect(400);
    await trade(m, holding.id, 'buy', { quantity: '-2', unitPrice: 100 }).expect(400);
    await trade(m, holding.id, 'buy', { quantity: '1' }).expect(400);
    await trade(m, holding.id, 'buy', { quantity: '1', unitPrice: 100, totalAmount: 100 }).expect(
      400,
    );
    await trade(m, holding.id, 'buy', { quantity: '1', unitPrice: 0 }).expect(400);
    await trade(m, holding.id, 'buy', { quantity: '1', unitPrice: 1_000_000_000_001 }).expect(400);
    await trade(m, holding.id, 'buy', { quantity: '1.5', unitPrice: 100 }).expect(400);
    await trade(m, holding.id, 'buy', {
      quantity: '1',
      unitPrice: 100,
      occurredAt: new Date(Date.now() + 86_400_000).toISOString(),
    }).expect(400);
  });

  it('only trades quantity-based holdings', async () => {
    const { m } = await setup();
    const cert = await m.holding(certificate());
    await trade(m, cert.id, 'buy', { quantity: '1', unitPrice: 100 }).expect(400);
  });
});

describe('certificates', () => {
  it('separates projected accrued interest from principal and recorded payments', async () => {
    const { m } = await setup();
    const cert = await m.holding(certificate());
    const start = addLocalDays(startOfToday(), -47);
    const anchor = localDate(start).day;
    const paidDays = daysBetween(start, addLocalMonths(start, 1, anchor));
    const accrued = interestForDays(5_000_000n, 2700, 47);
    expect(cert).toMatchObject({
      kind: 'CERTIFICATE',
      costBasis: 5_000_000,
      valueSource: 'CERTIFICATE',
      priceStatus: 'NOT_APPLICABLE',
      value: 5_000_000,
      profit: 0,
    });
    expect(cert.certificate).toMatchObject({
      status: 'ACTIVE',
      annualRateBp: 2700,
      payoutAmount: 112_500,
      monthlyIncome: 112_500,
      accruedInterest: Number(interestForDays(5_000_000n, 2700, 47)),
      paidInterest: 0,
      scheduledPaidInterest: Number(interestForDays(5_000_000n, 2700, paidDays)),
      unpaidInterest: Number(accrued),
      daysToMaturity: 318,
    });
    expect(cert.certificate.nextPayoutDate).toBe(dateKey(addLocalMonths(start, 2, anchor)));
  });

  it('accrues nothing before it starts and nothing past maturity', async () => {
    const { m } = await setup();
    const future = await m.holding(certificate({ startDate: inDays(10), endDate: inDays(375) }));
    expect(future.certificate).toMatchObject({ status: 'PENDING', accruedInterest: 0 });
    expect(future.value).toBe(5_000_000);
    const matured = await m.holding(certificate({ startDate: inDays(-400), endDate: inDays(-35) }));
    expect(matured.certificate).toMatchObject({
      status: 'MATURED',
      unpaidInterest: Number(interestForDays(5_000_000n, 2700, 365)),
      nextPayoutDate: null,
      daysToMaturity: 0,
      accruedInterest: Number(interestForDays(5_000_000n, 2700, 365)),
    });
    expect(matured.value).toBe(5_000_000);
  });

  it('pays only at the end for AT_MATURITY and has no monthly income', async () => {
    const { m } = await setup();
    const cert = await m.holding(certificate({ payoutFrequency: 'AT_MATURITY' }));
    expect(cert.certificate).toMatchObject({
      payoutAmount: null,
      monthlyIncome: null,
      paidInterest: 0,
      unpaidInterest: Number(interestForDays(5_000_000n, 2700, 47)),
    });
  });

  it('validates the terms', async () => {
    const { m } = await setup();
    const reject = (extra: Record<string, unknown>) => m.addHolding(certificate(extra)).expect(400);
    await reject({ principal: 0 });
    await reject({ principal: -1 });
    await reject({ principal: 1_000_000_000_001 });
    await reject({ annualRateBp: 0 });
    await reject({ annualRateBp: 10_001 });
    await reject({ annualRateBp: 27.5 });
    await reject({ payoutFrequency: 'WEEKLY' });
    await reject({ startDate: inDays(5), endDate: inDays(5) });
    await reject({ startDate: inDays(5), endDate: inDays(1) });
    await reject({ startDate: '15-03-2026' });
    await reject({ endDate: inDays(8000) });
    await reject({ name: '' });
  });

  it('edits the terms and shows them again', async () => {
    const { m } = await setup();
    const cert = await m.holding(certificate());
    const patched = await m
      .auth(http.patch(`/v1/holdings/${cert.id}`))
      .send({ annualRateBp: 3000, principal: 6_000_000 })
      .expect(200);
    expect(patched.body).toMatchObject({ costBasis: 6_000_000 });
    expect(patched.body.certificate).toMatchObject({ annualRateBp: 3000, principal: 6_000_000 });
    await m
      .auth(http.patch(`/v1/holdings/${cert.id}`))
      .send({ endDate: inDays(-100) })
      .expect(400);
  });
});

describe('real estate and other assets', () => {
  it('uses the owner’s value and tracks when it was last set', async () => {
    const { m } = await setup();
    const flat = await m.holding({
      kind: 'REAL_ESTATE',
      name: 'شقة التجمع',
      manualValue: 250_000_000,
      totalCost: 200_000_000,
    });
    expect(flat).toMatchObject({
      value: 250_000_000,
      valueSource: 'MANUAL',
      profit: 50_000_000,
      profitBp: 2500,
      unit: 'NONE',
      quantity: null,
    });
    expect(flat.valueAsOf).not.toBeNull();
    const revalued = await m
      .auth(http.patch(`/v1/holdings/${flat.id}`))
      .send({ manualValue: 260_000_000 })
      .expect(200);
    expect(revalued.body).toMatchObject({ value: 260_000_000, profit: 60_000_000 });
  });

  it('has no profit without a cost', async () => {
    const { m } = await setup();
    const car = await m.holding({ kind: 'OTHER', name: 'عربية', manualValue: 40_000_000 });
    expect(car).toMatchObject({ costBasis: null, profit: null, profitBp: null });
  });

  it('can be closed and reopened', async () => {
    const { m } = await setup();
    const car = await m.holding({ kind: 'OTHER', name: 'عربية', manualValue: 40_000_000 });
    const closed = await m
      .auth(http.patch(`/v1/holdings/${car.id}`))
      .send({ closed: true })
      .expect(200);
    expect(closed.body).toMatchObject({ closed: true, value: 0 });
    await m
      .auth(http.patch(`/v1/holdings/${car.id}`))
      .send({ note: 'x' })
      .expect(409);
    const reopened = await m
      .auth(http.patch(`/v1/holdings/${car.id}`))
      .send({ closed: false })
      .expect(200);
    expect(reopened.body).toMatchObject({ closed: false, value: 40_000_000 });
  });

  it('validates the value', async () => {
    const { m } = await setup();
    await m.addHolding({ kind: 'OTHER', name: 'x', manualValue: 0 }).expect(400);
    await m.addHolding({ kind: 'OTHER', name: 'x', manualValue: -5 }).expect(400);
    await m.addHolding({ kind: 'OTHER', name: 'x', manualValue: 1_000_000_000_001 }).expect(400);
    await m.addHolding({ kind: 'OTHER', manualValue: 100 }).expect(400);
  });
});

describe('listing and summary', () => {
  it('totals value, cost, profit and the certificates’ monthly income', async () => {
    const { m } = await setup();
    await m.price(
      { kind: 'STOCK', symbol: 'COMI', price: 8_400 },
      { kind: 'GOLD', symbol: '24', price: GOLD_BASE },
    );
    await m.holding(stock());
    await m.holding(certificate());
    await m.holding(gold());
    await m.holding({ kind: 'OTHER', name: 'عربية', manualValue: 40_000_000 });

    const all = await m.auth(http.get('/v1/holdings')).expect(200);
    expect(all.body.holdings).toHaveLength(4);
    const investments = await m
      .auth(http.get('/v1/holdings?kind=STOCK,CERTIFICATE,CRYPTO'))
      .expect(200);
    expect(investments.body.holdings.map((entry: { kind: string }) => entry.kind)).toEqual([
      'STOCK',
      'CERTIFICATE',
    ]);
    const { summary, holdings } = investments.body;
    const cert = holdings.find((entry: { kind: string }) => entry.kind === 'CERTIFICATE') as {
      value: number;
      profit: number;
    };
    const shares = holdings.find((entry: { kind: string }) => entry.kind === 'STOCK') as {
      value: number;
      profit: number;
    };
    expect(summary).toMatchObject({
      count: 2,
      value: cert.value + shares.value,
      invested: 5_000_000 + 288_000,
      profit: cert.profit + shares.profit,
      monthlyFixedIncome: 112_500,
      pricesStale: false,
    });
    expect(summary.byKind).toEqual([
      { kind: 'STOCK', count: 1, value: shares.value },
      { kind: 'CERTIFICATE', count: 1, value: cert.value },
    ]);
    await m.auth(http.get('/v1/holdings?kind=BONDS')).expect(400);
  });

  it('warns when a value rests on a missing price', async () => {
    const { m } = await setup();
    await m.holding(stock());
    const { body } = await m.auth(http.get('/v1/holdings')).expect(200);
    expect(body.summary.pricesStale).toBe(true);
  });

  it('counts what was paid for a holding that has no price yet', async () => {
    const { m } = await setup();
    await m.holding(stock());
    await m.holding(certificate());
    const { body } = await m.auth(http.get('/v1/holdings')).expect(200);
    expect(body.summary).toMatchObject({ invested: 5_000_000 + 288_000, profitBp: 0 });
  });
});

describe('editing and deleting', () => {
  it('corrects quantity and cost without recording a trade', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock());
    const patched = await m
      .auth(http.patch(`/v1/holdings/${holding.id}`))
      .send({ quantity: '50', averageCost: 7_000, name: 'CIB' })
      .expect(200);
    expect(patched.body).toMatchObject({ quantity: '50', costBasis: 350_000, name: 'CIB' });
    const detail = await m.auth(http.get(`/v1/holdings/${holding.id}`)).expect(200);
    expect(detail.body.trades).toHaveLength(1);
  });

  it('refuses edits that do not fit the kind', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock());
    const patch = (body: Record<string, unknown>) =>
      m.auth(http.patch(`/v1/holdings/${holding.id}`)).send(body);
    await patch({ manualValue: 100 }).expect(400);
    await patch({ annualRateBp: 100 }).expect(400);
    await patch({ closed: true }).expect(400);
    await patch({ quantity: '0' }).expect(400);
    await patch({ averageCost: 100, totalCost: 100 }).expect(400);
    const cert = await m.holding(certificate());
    await m
      .auth(http.patch(`/v1/holdings/${cert.id}`))
      .send({ quantity: '5' })
      .expect(400);
    await m
      .auth(http.patch(`/v1/holdings/${cert.id}`))
      .send({ totalCost: 5 })
      .expect(400);
  });

  it('deletes a holding with its trades', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock());
    await m.auth(http.delete(`/v1/holdings/${holding.id}`)).expect(204);
    await m.auth(http.get(`/v1/holdings/${holding.id}`)).expect(404);
    expect((await m.auth(http.get('/v1/holdings')).expect(200)).body.holdings).toEqual([]);
  });
});

describe('authorization', () => {
  it('answers 404 for another user’s holding on every route', async () => {
    const { m } = await setup();
    const holding = await m.holding(stock());
    const other = await signIn('01033334444');
    const theirs = markets(http, '', other.bearer);
    const id = holding.id;
    await theirs.auth(http.get(`/v1/holdings/${id}`)).expect(404);
    await theirs
      .auth(http.patch(`/v1/holdings/${id}`))
      .send({ note: 'x' })
      .expect(404);
    await theirs.auth(http.delete(`/v1/holdings/${id}`)).expect(404);
    await theirs
      .auth(http.post(`/v1/holdings/${id}/buy`))
      .send({ quantity: '1', unitPrice: 5 })
      .expect(404);
    await theirs
      .auth(http.post(`/v1/holdings/${id}/sell`))
      .send({ quantity: '1', unitPrice: 5 })
      .expect(404);
    expect((await theirs.auth(http.get('/v1/holdings')).expect(200)).body.holdings).toEqual([]);
    await http.get(`/v1/holdings/${id}`).expect(401);
  });

  it('rejects a malformed id', async () => {
    const { m } = await setup();
    await m.auth(http.get('/v1/holdings/not-an-id')).expect(400);
  });
});

describe('free plan quota', () => {
  it('allows more than five open holdings', async () => {
    const { m } = await setup();
    for (let index = 0; index < 7; index += 1) {
      await m.holding({ kind: 'OTHER', name: `Asset ${index}`, manualValue: 1_000 + index });
    }
  });
});

describe('correcting and deleting trades', () => {
  type Finance = ReturnType<typeof finance>;
  interface TradedHolding {
    holding: {
      quantity: string;
      costBasis: number;
      realizedProfit: number;
      closed: boolean;
    };
    trades: {
      id: string;
      type: string;
      amount: number;
      realizedProfit: number | null;
      editable: boolean;
    }[];
  }

  async function traded() {
    const { m, f } = await setup();
    const cash = await f.account({ kind: 'BANK', openingBalance: 1_000_000 });
    const holding = await m.holding(
      stock({ quantity: '10', averageCost: 10_000, accountId: cash }),
    );
    return { m, f, cash, id: holding.id as string };
  }

  async function record(
    f: Finance,
    id: string,
    action: 'buy' | 'sell',
    body: object,
  ): Promise<TradedHolding> {
    const request = f.auth(http.post(`/v1/holdings/${id}/${action}`)).send(body);
    return (await request.expect(201)).body as TradedHolding;
  }
  const detail = async (f: Finance, id: string) =>
    (await f.auth(http.get(`/v1/holdings/${id}`)).expect(200)).body as TradedHolding;
  const edit = (f: Finance, id: string, trade: string) =>
    f.auth(http.patch(`/v1/holdings/${id}/trades/${trade}`));
  const undo = (f: Finance, id: string, trade: string) =>
    f.auth(http.delete(`/v1/holdings/${id}/trades/${trade}`));
  const newest = (body: TradedHolding) => body.trades[0]?.id ?? '';
  const oldest = (body: TradedHolding) => body.trades.at(-1)?.id ?? '';

  it('recomputes cost and later sale profits when an early purchase changes', async () => {
    const { f, cash, id } = await traded();
    await record(f, id, 'buy', { quantity: '5', totalAmount: 65_000, accountId: cash });
    const sold = await record(f, id, 'sell', {
      quantity: '5',
      totalAmount: 75_000,
      accountId: cash,
    });
    expect(sold.holding).toMatchObject({ costBasis: 110_000, realizedProfit: 20_000 });
    expect(sold.trades.every((trade) => trade.editable)).toBe(true);
    expect(await f.balance(cash)).toBe(1_000_000 - 100_000 - 65_000 + 75_000);

    const { body } = await edit(f, id, oldest(sold))
      .send({ quantity: '20', unitPrice: 5_500 })
      .expect(200);
    // 20 for 110,000 plus 5 for 65,000 is 7,000 a share; the sale took five of them.
    expect(body.holding).toMatchObject({
      quantity: '20',
      costBasis: 140_000,
      averageCost: 7_000,
      realizedProfit: 40_000,
    });
    expect(body.trades[0]).toMatchObject({ type: 'SELL', realizedProfit: 40_000 });
    expect(await f.balance(cash)).toBe(1_000_000 - 110_000 - 65_000 + 75_000);
  });

  it('gives the same result as recording the trade right the first time', async () => {
    const wrong = await traded();
    await record(wrong.f, wrong.id, 'buy', { quantity: '3', totalAmount: 10_001 });
    const bought = newest(await detail(wrong.f, wrong.id));
    await record(wrong.f, wrong.id, 'sell', { quantity: '4', totalAmount: 50_000 });
    await record(wrong.f, wrong.id, 'sell', { quantity: '2', totalAmount: 30_000 });
    const fixed = await edit(wrong.f, wrong.id, bought)
      .send({ quantity: '7', totalAmount: 33_333 })
      .expect(200);

    const right = await wrong.m.holding(stock({ quantity: '10', averageCost: 10_000 }));
    const rightId = right.id as string;
    await record(wrong.f, rightId, 'buy', { quantity: '7', totalAmount: 33_333 });
    await record(wrong.f, rightId, 'sell', { quantity: '4', totalAmount: 50_000 });
    const expected = await record(wrong.f, rightId, 'sell', {
      quantity: '2',
      totalAmount: 30_000,
    });
    const facts = (body: TradedHolding) => ({
      quantity: body.holding.quantity,
      costBasis: body.holding.costBasis,
      realizedProfit: body.holding.realizedProfit,
      trades: body.trades.map((trade) => [trade.type, trade.amount, trade.realizedProfit]),
    });
    expect(facts(fixed.body as TradedHolding)).toEqual(facts(expected));
  });

  it('keeps the total when only the quantity changes, and prices per unit when asked', async () => {
    const { f, cash, id } = await traded();
    const first = oldest(await detail(f, id));
    const kept = await edit(f, id, first).send({ quantity: '8' }).expect(200);
    expect(kept.body.holding).toMatchObject({ quantity: '8', costBasis: 100_000 });
    const priced = await edit(f, id, first).send({ unitPrice: 11_000 }).expect(200);
    expect(priced.body.holding).toMatchObject({ quantity: '8', costBasis: 88_000 });
    expect(await f.balance(cash)).toBe(912_000);
  });

  it('moves the account movement of a trade between accounts, off them and back', async () => {
    const { f, cash, id } = await traded();
    const bank = await f.account({ kind: 'BANK', name: 'بنك', openingBalance: 500_000 });
    const first = oldest(await detail(f, id));
    await edit(f, id, first).send({ accountId: bank, totalAmount: 90_000 }).expect(200);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect(await f.balance(bank)).toBe(410_000);
    const off = await edit(f, id, first).send({ accountId: null }).expect(200);
    expect(off.body.trades[0].accountId).toBeNull();
    expect(off.body.holding.costBasis).toBe(90_000);
    expect(await f.balance(bank)).toBe(500_000);
    await edit(f, id, first).send({ accountId: cash }).expect(200);
    expect(await f.balance(cash)).toBe(910_000);
  });

  it('moves the purchase date of the holding with its first trade', async () => {
    const { f, id } = await traded();
    const occurredAt = new Date(Date.now() - 40 * 86_400_000).toISOString();
    const { body } = await edit(f, id, oldest(await detail(f, id)))
      .send({ occurredAt })
      .expect(200);
    expect(body.trades[0].occurredAt).toBe(occurredAt);
    expect(body.holding.createdAt).toBe(occurredAt);
    await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({
        disposition: 'CASH',
        amount: 500,
        occurredAt: new Date(Date.now() - 30 * 86_400_000).toISOString(),
      })
      .expect(201);
    const late = await edit(f, id, body.trades[0].id as string)
      .send({ occurredAt: new Date(Date.now() - 86_400_000).toISOString() })
      .expect(400);
    expect(late.body.error.details.reason).toBe('AFTER_DISTRIBUTION');
  });

  it('refuses a change that would leave a later sale without enough units', async () => {
    const { f, cash, id } = await traded();
    const sold = await record(f, id, 'sell', {
      quantity: '6',
      totalAmount: 72_000,
      accountId: cash,
    });
    for (const attempt of [
      undo(f, id, oldest(sold)),
      edit(f, id, oldest(sold)).send({ quantity: '5' }),
      edit(f, id, newest(sold)).send({ quantity: '11' }),
    ]) {
      const response = await attempt;
      expect(response.status).toBe(409);
      expect(response.body.error.details.reason).toBe('EXCEEDS_HELD');
    }
    expect((await detail(f, id)).holding).toMatchObject({ quantity: '4', costBasis: 40_000 });
    expect(await f.balance(cash)).toBe(972_000);
  });

  it('reopens a sold-out holding when its sale is deleted', async () => {
    const { f, cash, id } = await traded();
    const sold = await record(f, id, 'sell', {
      quantity: '10',
      totalAmount: 130_000,
      accountId: cash,
    });
    expect(sold.holding.closed).toBe(true);
    const { body } = await undo(f, id, newest(sold)).expect(200);
    expect(body.holding).toMatchObject({
      closed: false,
      quantity: '10',
      costBasis: 100_000,
      realizedProfit: 0,
    });
    expect(await f.balance(cash)).toBe(900_000);
  });

  it('returns the money of the only trade and lets the empty holding be deleted', async () => {
    const { f, cash, id } = await traded();
    await f.auth(http.delete(`/v1/holdings/${id}`)).expect(409);
    const { body } = await undo(f, id, oldest(await detail(f, id))).expect(200);
    expect(body).toMatchObject({ trades: [], holding: { closed: true, quantity: '0' } });
    expect(await f.balance(cash)).toBe(1_000_000);
    await f.auth(http.delete(`/v1/holdings/${id}`)).expect(204);
  });

  it('allows only a provably latest trade after a manual correction', async () => {
    const { m, f } = await setup();
    const id = (await m.holding(stock({ quantity: '10', averageCost: 10_000 }))).id as string;
    await f
      .auth(http.patch(`/v1/holdings/${id}`))
      .send({ quantity: '20' })
      .expect(200);
    const corrected = await detail(f, id);
    expect(corrected.trades[0]?.editable).toBe(false);
    const refused = await undo(f, id, oldest(corrected)).expect(409);
    expect(refused.body.error.details.reason).toBe('HISTORY_CORRECTED');

    const sold = await record(f, id, 'sell', { quantity: '5', totalAmount: 40_000 });
    expect(sold.holding).toMatchObject({ quantity: '15', costBasis: 75_000 });
    expect(sold.trades.map((trade) => trade.editable)).toEqual([true, false]);
    const changed = await edit(f, id, newest(sold)).send({ quantity: '10' }).expect(200);
    expect(changed.body.holding).toMatchObject({
      quantity: '10',
      costBasis: 50_000,
      realizedProfit: -10_000,
    });
    const back = await undo(f, id, newest(sold)).expect(200);
    expect(back.body.holding).toMatchObject({ quantity: '20', costBasis: 100_000 });

    const again = await record(f, id, 'buy', { quantity: '1', totalAmount: 9_000 });
    expect(again.trades[0]?.editable).toBe(true);
    await f
      .auth(http.patch(`/v1/holdings/${id}`))
      .send({ quantity: '30' })
      .expect(200);
    expect((await detail(f, id)).trades[0]?.editable).toBe(false);
  });

  it('refuses a manual correction while a trade moved an account, so its undo stays exact', async () => {
    const { f, id } = await traded();
    const before = (await detail(f, id)).holding;
    await f
      .auth(http.patch(`/v1/holdings/${id}`))
      .send({ quantity: '20' })
      .expect(409);
    expect((await detail(f, id)).holding).toMatchObject({
      quantity: before.quantity,
      costBasis: before.costBasis,
    });
  });

  it('deletes once and keeps the balance right when asked twice at the same moment', async () => {
    const { f, cash, id } = await traded();
    const bought = await record(f, id, 'buy', {
      quantity: '5',
      totalAmount: 65_000,
      accountId: cash,
    });
    const results = await Promise.all([undo(f, id, newest(bought)), undo(f, id, newest(bought))]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 404]);
    expect((await detail(f, id)).holding).toMatchObject({ quantity: '10', costBasis: 100_000 });
    expect(await f.balance(cash)).toBe(900_000);
  });

  it('rejects bad changes, other holdings, other people and unusable accounts', async () => {
    const { m, f, cash, id } = await traded();
    const first = oldest(await detail(f, id));
    await edit(f, id, first).send({}).expect(400);
    await edit(f, id, first).send({ quantity: '1.5' }).expect(400);
    await edit(f, id, first).send({ quantity: '0' }).expect(400);
    await edit(f, id, first).send({ unitPrice: 5, totalAmount: 5 }).expect(400);
    await edit(f, id, first).send({ quantity: '1000', unitPrice: 1_000_000_000_000 }).expect(400);
    await edit(f, id, first)
      .send({ occurredAt: new Date(Date.now() + 86_400_000).toISOString() })
      .expect(400);
    const dollars = await f.account({ name: 'دولار', currency: 'USD' });
    await edit(f, id, first).send({ accountId: dollars }).expect(400);
    const second = await m.holding(stock({ symbol: 'HRHO' }));
    await edit(f, second.id as string, first)
      .send({ quantity: '1' })
      .expect(404);

    const stranger = finance(http, (await signIn('01033334444')).bearer);
    const foreign = await stranger.account();
    await edit(stranger, id, first).send({ quantity: '1' }).expect(404);
    await undo(stranger, id, first).expect(404);
    await edit(f, id, first).send({ accountId: foreign }).expect(404);
    expect(await f.balance(cash)).toBe(900_000);
  });
});
