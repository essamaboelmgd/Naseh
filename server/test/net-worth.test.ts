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

const { http, db, container, signIn, signInAsAdmin } = useTestApp();

const HOUR = 3_600_000;
const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));
const dayValue = (key: string) => new Date(`${key}T00:00:00.000Z`);

async function setup(phone = '01011112222') {
  const admin = await signInAsAdmin();
  const user = await signIn(phone);
  return {
    m: markets(http, admin.bearer, user.bearer),
    f: finance(http, user.bearer),
    userId: user.user.id,
  };
}

type Setup = Awaited<ReturnType<typeof setup>>;

const overview = async (s: Setup, query = ''): Promise<Json> =>
  (await s.m.auth(http.get(`/v1/net-worth${query}`)).expect(200)).body;

const snapshot = (userId: string, day: string, netWorth: number) =>
  db.netWorthSnapshot.create({
    data: {
      userId,
      day: dayValue(day),
      netWorth: BigInt(netWorth),
      assets: BigInt(Math.max(netWorth, 0)),
      liabilities: 0n,
    },
  });

const monthsAgoKey = (months: number) => {
  const today = startOfToday();
  return dateKey(addLocalMonths(today, -months, localDate(today).day));
};

describe('net worth totals', () => {
  it('is zero for a new user and has no allocation or change', async () => {
    const s = await setup();
    const body = await overview(s);
    expect(body).toMatchObject({
      currency: 'EGP',
      netWorth: 0,
      assetsTotal: 0,
      liabilitiesTotal: 0,
      range: '3m',
      change: null,
      monthChange: null,
      allocation: [],
      pricesStale: false,
    });
    expect(body.liabilities).toEqual({ total: 0, items: [] });
    expect(body.series).toHaveLength(1);
  });

  it('adds account balances and holdings at today’s prices and subtracts what is owed', async () => {
    const s = await setup();
    const { f, m } = s;
    await f.account({ name: 'الأهلي', kind: 'BANK', openingBalance: 1_500_000 });
    await f.account({ name: 'محفظة', kind: 'WALLET', openingBalance: 615_000 });
    await m.price(
      { kind: 'GOLD', symbol: '24', price: GOLD_BASE },
      { kind: 'STOCK', symbol: 'COMI', price: 8_400 },
    );
    await m.holding({ kind: 'GOLD', karat: 21, quantity: '30', totalCost: 10_000_000 });
    await m.holding({ kind: 'STOCK', symbol: 'COMI', quantity: '40', averageCost: 7_200 });
    const person = await f.person();
    await f.debt(person, { direction: 'LENT', amount: 200_000 });
    await f.debt(person, { direction: 'BORROWED', amount: 700_000, title: 'سلفة من أحمد' });

    const body = await overview(s);
    const assets = 2_115_000 + 11_970_000 + 336_000 + 200_000;
    expect(body.assetsTotal).toBe(assets);
    expect(body.liabilitiesTotal).toBe(700_000);
    expect(body.netWorth).toBe(assets - 700_000);
    expect(body.liabilities.items).toEqual([
      expect.objectContaining({
        kind: 'DEBT',
        name: 'سلفة من أحمد',
        amount: 700_000,
        personName: 'أحمد',
      }),
    ]);
    const byClass = Object.fromEntries(
      body.allocation.map((entry: { class: string }) => [entry.class, entry]),
    );
    expect(byClass.CASH_BANK).toMatchObject({ total: 2_115_000, count: 2 });
    expect(byClass.GOLD).toMatchObject({ total: 11_970_000, count: 1, grams: '30' });
    expect(byClass.STOCK).toMatchObject({ total: 336_000 });
    expect(byClass.RECEIVABLE).toMatchObject({ total: 200_000, count: 1 });
  });

  it('counts credit card balances, overdrafts and installments as liabilities', async () => {
    const s = await setup();
    const { f } = s;
    await f.account({ name: 'كاش', openingBalance: 5_000_000 });
    await f.account({
      name: 'بطاقة CIB',
      kind: 'CREDIT_CARD',
      last4: '4242',
      openingBalance: -860_000,
      dueDay: 5,
      statementDay: 20,
    });
    await f.account({ name: 'سحب على المكشوف', kind: 'BANK', openingBalance: -10_000 });
    const plan = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'INSTALLMENT',
        name: 'قسط العربية',
        amount: 300_000,
        frequency: 'MONTHLY',
        nextDueDate: inDays(10),
        totalInstallments: 36,
      })
      .expect(201);

    const body = await overview(s);
    const byKind = Object.fromEntries(
      body.liabilities.items.map((item: { kind: string }) => [item.kind, item]),
    );
    expect(byKind.CREDIT_CARD).toMatchObject({ name: 'بطاقة CIB', amount: 860_000, last4: '4242' });
    expect(byKind.CREDIT_CARD.dueDate).not.toBeNull();
    expect(byKind.OVERDRAFT).toMatchObject({ amount: 10_000 });
    expect(byKind.INSTALLMENT).toMatchObject({
      sourceId: plan.body.id,
      amount: 36 * 300_000,
      paidCount: 0,
      totalCount: 36,
      remainingCount: 36,
    });
    expect(body.liabilitiesTotal).toBe(860_000 + 10_000 + 36 * 300_000);
    expect(body.netWorth).toBe(5_000_000 - body.liabilitiesTotal);
  });

  it('lowers an installment by what was paid', async () => {
    const s = await setup();
    const { f } = s;
    const cash = await f.account({ openingBalance: 5_000_000 });
    const plan = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'INSTALLMENT',
        name: 'قسط',
        amount: 100_000,
        frequency: 'MONTHLY',
        nextDueDate: inDays(-1),
        totalInstallments: 6,
        accountId: cash,
      })
      .expect(201);
    await f
      .auth(http.post(`/v1/recurring/${plan.body.id}/pay`))
      .send({})
      .expect(201);
    const body = await overview(s);
    expect(body.liabilities.items[0]).toMatchObject({
      amount: 500_000,
      paidCount: 1,
      remainingCount: 5,
    });
  });

  it('leaves out excluded accounts, other currencies and debts kept out of net worth', async () => {
    const s = await setup();
    const { f } = s;
    await f.account({ name: 'محسوب', openingBalance: 100_000 });
    await f.account({ name: 'مستثنى', openingBalance: 900_000, excludeFromTotal: true });
    await f.account({ name: 'دولار', openingBalance: 77_700, currency: 'USD' });
    const person = await f.person();
    const hidden = await f.debt(person, { direction: 'BORROWED', amount: 400_000 });
    await f
      .auth(http.patch(`/v1/debts/${hidden.id}`))
      .send({ includeInNetWorth: false })
      .expect(200);

    const body = await overview(s);
    expect(body).toMatchObject({ netWorth: 100_000, assetsTotal: 100_000, liabilitiesTotal: 0 });
    expect(body.otherCurrencies).toEqual([{ currency: 'USD', total: 77_700 }]);
  });

  it('counts only what is still owed on a debt', async () => {
    const s = await setup();
    const { f } = s;
    const person = await f.person();
    const debt = await f.debt(person, { direction: 'BORROWED', amount: 500_000 });
    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 120_000 })
      .expect(201);
    expect((await overview(s)).liabilitiesTotal).toBe(380_000);
  });

  it('can be negative', async () => {
    const s = await setup();
    const { f } = s;
    const person = await f.person();
    await f.debt(person, { direction: 'BORROWED', amount: 500_000 });
    const body = await overview(s);
    expect(body).toMatchObject({ netWorth: -500_000, assetsTotal: 0, allocation: [] });
  });

  it('values certificates at principal plus unpaid interest and flags a missing price', async () => {
    const s = await setup();
    await s.m.holding({
      kind: 'CERTIFICATE',
      name: 'شهادة',
      principal: 5_000_000,
      annualRateBp: 2700,
      startDate: inDays(-47),
      endDate: inDays(318),
      payoutFrequency: 'MONTHLY',
    });
    await s.m.holding({ kind: 'STOCK', symbol: 'COMI', quantity: '10', averageCost: 8_000 });
    const body = await overview(s);
    const start = addLocalDays(startOfToday(), -47);
    const paidDays = daysBetween(start, addLocalMonths(start, 1, localDate(start).day));
    const unpaid =
      interestForDays(5_000_000n, 2700, 47) - interestForDays(5_000_000n, 2700, paidDays);
    const cert = body.allocation.find((entry: { class: string }) => entry.class === 'CERTIFICATE');
    expect(cert.total).toBe(5_000_000 + Number(unpaid));
    expect(body.pricesStale).toBe(true);
    expect(body.allocation.find((entry: { class: string }) => entry.class === 'STOCK').total).toBe(
      80_000,
    );
  });

  it('keeps one user’s wealth out of another’s', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 1_000_000 });
    const other = await signIn('01033334444');
    const theirs = markets(http, '', other.bearer);
    const body = (await theirs.auth(http.get('/v1/net-worth')).expect(200)).body;
    expect(body.netWorth).toBe(0);
    await http.get('/v1/net-worth').expect(401);
  });
});

describe('allocation in basis points', () => {
  it('adds up to exactly 10000 and lists the largest first', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await s.m.holding({ kind: 'OTHER', name: 'أ', manualValue: 100_000 });
    await s.m.holding({ kind: 'OTHER', name: 'ب', manualValue: 100_000 });
    await s.m.holding({ kind: 'REAL_ESTATE', name: 'ج', manualValue: 3 });
    const body = await overview(s);
    const bps = body.allocation.map((entry: { shareBp: number }) => entry.shareBp);
    expect(bps.reduce((a: number, b: number) => a + b, 0)).toBe(10_000);
    const totals = body.allocation.map((entry: { total: number }) => entry.total);
    expect(totals).toEqual([...totals].sort((a: number, b: number) => b - a));
  });

  it('splits thirds as 3334, 3333 and 3333', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await s.m.holding({ kind: 'OTHER', name: 'أ', manualValue: 100_000 });
    await s.m.holding({ kind: 'REAL_ESTATE', name: 'ب', manualValue: 100_000 });
    const body = await overview(s);
    expect(body.allocation.map((entry: { shareBp: number }) => entry.shareBp).sort()).toEqual([
      3333, 3333, 3334,
    ]);
  });

  it('gives the whole 10000 to a single class', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 123_457 });
    const body = await overview(s);
    expect(body.allocation).toEqual([
      { class: 'CASH_BANK', total: 123_457, shareBp: 10_000, count: 1, grams: null },
    ]);
  });
});

describe('history and change', () => {
  it('writes today’s snapshot when the net worth is read and keeps one row a day', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await overview(s);
    await s.f.account({ name: 'تاني', openingBalance: 50_000 });
    const body = await overview(s);
    expect(body.series).toHaveLength(1);
    expect(body.series[0]).toMatchObject({ date: dateKey(new Date()), netWorth: 150_000 });
    expect(await db.netWorthSnapshot.count({ where: { userId: s.userId } })).toBe(1);
  });

  it('compares with the snapshot at the start of the range', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 1_000_000 });
    await snapshot(s.userId, monthsAgoKey(3), 800_000);
    await snapshot(s.userId, monthsAgoKey(2), 900_000);
    await snapshot(s.userId, monthsAgoKey(1), 950_000);

    const body = await overview(s, '?range=3m');
    expect(body.change).toEqual({ amount: 200_000, bp: 2500, since: monthsAgoKey(3) });
    expect(body.monthChange).toEqual({ amount: 50_000, bp: 526, since: monthsAgoKey(1) });
    expect(body.series.map((point: { netWorth: number }) => point.netWorth)).toEqual([
      800_000, 900_000, 950_000, 1_000_000,
    ]);
    const month = await overview(s, '?range=1m');
    expect(month.change.since).toBe(monthsAgoKey(1));
    expect(month.series).toHaveLength(2);
  });

  it('uses the oldest snapshot there is when history is shorter than the range', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 1_000_000 });
    await snapshot(s.userId, inDays(-10), 900_000);
    const body = await overview(s, '?range=1y');
    expect(body.change).toEqual({ amount: 100_000, bp: 1111, since: inDays(-10) });
  });

  it('has no percent when the earlier net worth was not positive', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await snapshot(s.userId, inDays(-5), 0);
    const body = await overview(s);
    expect(body.change).toEqual({ amount: 100_000, bp: null, since: inDays(-5) });
  });

  it('does not stretch the comparison back over a long gap', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await snapshot(s.userId, monthsAgoKey(14), 10_000);
    expect((await overview(s, '?range=3m')).change).toBeNull();
    expect((await overview(s, '?range=all')).change).toMatchObject({
      amount: 90_000,
      since: monthsAgoKey(14),
    });
  });

  it('shows a fall as a negative change', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await snapshot(s.userId, monthsAgoKey(2), 125_000);
    const body = await overview(s);
    expect(body.change).toMatchObject({ amount: -25_000, bp: -2000 });
  });

  it('returns every snapshot for the range "all" and rejects an unknown range', async () => {
    const s = await setup();
    await s.f.account({ openingBalance: 100_000 });
    await snapshot(s.userId, monthsAgoKey(14), 10_000);
    const all = await overview(s, '?range=all');
    expect(all.series[0]).toMatchObject({ date: monthsAgoKey(14), netWorth: 10_000 });
    expect((await overview(s, '?range=1y')).series).toHaveLength(1);
    await s.m.auth(http.get('/v1/net-worth?range=5y')).expect(400);
  });
});

describe('daily snapshot job', () => {
  it('writes one snapshot per active user (suspended ones skipped) and is safe to run twice', async () => {
    const first = await setup('01011112222');
    await first.f.account({ openingBalance: 100_000 });
    const second = await signIn('01033334444');
    await finance(http, second.bearer).account({ openingBalance: 7_000 });
    const suspended = await signIn('01055556666');
    await db.user.update({ where: { id: suspended.user.id }, data: { status: 'SUSPENDED' } });

    expect(await container.netWorth.snapshotAll()).toBe(3);
    expect(await container.netWorth.snapshotAll()).toBe(3);
    const rows = await db.netWorthSnapshot.findMany({ orderBy: { netWorth: 'asc' } });
    expect(rows.map((row) => Number(row.netWorth))).toEqual([0, 7_000, 100_000]);
  });
});

describe('gold screen', () => {
  it('shows each karat with price, change and the user’s grams', async () => {
    const s = await setup();
    const yesterday = new Date(startOfToday().getTime() - HOUR).toISOString();
    await s.m.price({ kind: 'GOLD', symbol: '24', price: 450_000, asOf: yesterday });
    await s.m.price({ kind: 'GOLD', symbol: '24', price: GOLD_BASE });
    await s.m.holding({ kind: 'GOLD', karat: 24, quantity: '10', totalCost: 4_000_000 });
    await s.m.holding({ kind: 'GOLD', karat: 21, quantity: '30', totalCost: 10_000_000 });
    await s.m.holding({ kind: 'GOLD', karat: 18, quantity: '2', totalCost: 600_000 });
    await s.m.holding({ kind: 'GOLD', goldForm: 'POUND', quantity: '1', totalCost: 3_000_000 });
    await s.m
      .auth(http.post('/v1/price-alerts'))
      .send({ kind: 'GOLD', symbol: '21', direction: 'BELOW', target: 390_000 })
      .expect(201);
    await s.m
      .auth(http.post('/v1/price-alerts'))
      .send({ kind: 'STOCK', symbol: 'COMI', direction: 'ABOVE', target: 9_000 })
      .expect(201);

    const { body } = await s.m.auth(http.get('/v1/gold')).expect(200);
    expect(body).toMatchObject({
      hasPrice: true,
      stale: false,
      totalGrams: '50',
      cost: 17_600_000,
    });
    const karats = Object.fromEntries(
      body.karats.map((entry: { karat: number }) => [entry.karat, entry]),
    );
    expect(karats[24]).toMatchObject({ pricePerGram: 456_000, grams: '10', value: 4_560_000 });
    expect(karats[21]).toMatchObject({
      pricePerGram: 399_000,
      grams: '30',
      value: 11_970_000,
      dayChange: { amount: 399_000 - 393_750 },
    });
    expect(karats[18]).toMatchObject({ pricePerGram: 342_000, grams: '2', value: 684_000 });
    expect(body.pound).toMatchObject({ pricePerPound: 3_192_000, pieces: '1', value: 3_192_000 });
    expect(body.value).toBe(4_560_000 + 11_970_000 + 684_000 + 3_192_000);
    expect(body.profit).toBe(body.value - 17_600_000);
    expect(body.weekChangeBp).toBeNull();
    expect(body.holdings).toHaveLength(4);
    expect(body.alerts).toHaveLength(1);
    expect(body.alerts[0]).toMatchObject({ symbol: '21', currentPrice: 399_000 });
  });

  it('works before any price exists', async () => {
    const s = await setup();
    const { body } = await s.m.auth(http.get('/v1/gold')).expect(200);
    expect(body).toMatchObject({ hasPrice: false, asOf: null, value: 0, totalGrams: '0' });
    expect(body.karats).toHaveLength(3);
    expect(body.karats[0].pricePerGram).toBeNull();
    expect(body.pound.pricePerPound).toBeNull();
  });

  it('flags a stale gold price', async () => {
    const s = await setup();
    await s.m.price({
      kind: 'GOLD',
      symbol: '24',
      price: GOLD_BASE,
      asOf: new Date(Date.now() - 72 * HOUR).toISOString(),
    });
    const { body } = await s.m.auth(http.get('/v1/gold')).expect(200);
    expect(body.stale).toBe(true);
  });
});
