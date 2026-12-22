import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();

const today = () => startOfToday();
const daysFromToday = (days: number) => dateKey(addLocalDays(today(), days));

async function setup(openingBalance = 100_000) {
  const session = await signIn();
  const f = finance(http, session.bearer);
  const accountId = await f.account({ kind: 'BANK', openingBalance });
  return { f, accountId };
}

type Finance = ReturnType<typeof finance>;

const createHolding = (f: Finance, body: Record<string, unknown>) =>
  f.auth(http.post('/v1/holdings')).send(body);

/** Pretends the payout mode was switched on long ago so past due dates are collected. */
const backdateAutoSince = (id: string, key: string) =>
  db.holding.update({ where: { id }, data: { yieldAutoSince: new Date(`${key}T00:00:00Z`) } });

const certificate = (overrides: Record<string, unknown> = {}) => ({
  kind: 'CERTIFICATE',
  name: 'Bank certificate',
  principal: 100_000,
  annualRateBp: 1000,
  startDate: daysFromToday(-75),
  endDate: daysFromToday(290),
  payoutFrequency: 'MONTHLY',
  ...overrides,
});

describe('certificate paid out to an account', () => {
  it('pays each due period once to the chosen account and keeps the principal', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(
      f,
      certificate({ yieldHandling: 'PAYOUT', payoutAccountId: accountId }),
    ).expect(201);
    const id = created.body.id as string;
    expect(created.body).toMatchObject({ yieldHandling: 'PAYOUT', payoutAccountId: accountId });

    await f.auth(http.get('/v1/holdings')).expect(200);
    expect(await f.balance(accountId)).toBe(100_000);

    await backdateAutoSince(id, daysFromToday(-76));
    const listed = await f.auth(http.get('/v1/holdings')).expect(200);
    await f.auth(http.get(`/v1/holdings/${id}`)).expect(200);
    expect(await f.balance(accountId)).toBe(100_000 + 2 * 833);
    expect(listed.body.holdings[0]).toMatchObject({ value: 100_000, cashYield: 2 * 833 });

    const detail = await f.auth(http.get(`/v1/holdings/${id}`)).expect(200);
    expect(detail.body.yields).toHaveLength(2);
    expect(detail.body.yields[0]).toMatchObject({
      disposition: 'CASH',
      amount: 833,
      accountId,
    });
  });

  it('pays 100 on a 1000 certificate at 10% a year when it matures', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(
      f,
      certificate({
        startDate: daysFromToday(-366),
        endDate: daysFromToday(-1),
        payoutFrequency: 'ANNUAL',
        yieldHandling: 'PAYOUT',
        payoutAccountId: accountId,
      }),
    ).expect(201);
    await backdateAutoSince(created.body.id as string, daysFromToday(-367));
    await f.auth(http.get('/v1/holdings')).expect(200);
    expect(await f.balance(accountId)).toBe(100_000 + 10_000);
    const again = await f.auth(http.get('/v1/holdings')).expect(200);
    expect(await f.balance(accountId)).toBe(110_000);
    expect(again.body.holdings[0]).toMatchObject({ value: 100_000, profit: 10_000 });
  });

  it('does not backfill periods that were due before payout was switched on', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(f, certificate()).expect(201);
    await f
      .auth(http.patch(`/v1/holdings/${created.body.id}`))
      .send({ yieldHandling: 'PAYOUT', payoutAccountId: accountId })
      .expect(200);
    await f.auth(http.get('/v1/holdings')).expect(200);
    expect(await f.balance(accountId)).toBe(100_000);
  });

  it('keeps a voided payout void', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(
      f,
      certificate({ yieldHandling: 'PAYOUT', payoutAccountId: accountId }),
    ).expect(201);
    const id = created.body.id as string;
    await backdateAutoSince(id, daysFromToday(-76));
    const detail = await f.auth(http.get(`/v1/holdings/${id}`)).expect(200);
    const first = detail.body.yields[0] as { id: string };
    await f
      .auth(http.post(`/v1/holdings/${id}/yields/${first.id}/void`))
      .set('Idempotency-Key', randomUUID())
      .send({})
      .expect(200);
    const after = await f.auth(http.get(`/v1/holdings/${id}`)).expect(200);
    expect(after.body.yields).toHaveLength(1);
    expect(await f.balance(accountId)).toBe(100_000 + 833);
  });

  it('rejects payout setups that cannot work', async () => {
    const { f, accountId } = await setup();
    const other = finance(http, (await signIn('01033334444')).bearer);
    const foreign = await other.account({ kind: 'BANK' });
    await createHolding(f, certificate({ yieldHandling: 'PAYOUT' })).expect(400);
    await createHolding(f, certificate({ payoutAccountId: accountId })).expect(400);
    await createHolding(
      f,
      certificate({ yieldHandling: 'PAYOUT', payoutAccountId: foreign }),
    ).expect(404);
    await createHolding(f, certificate({ payoutFrequency: 'DAILY' })).expect(400);
    await createHolding(
      f,
      certificate({ yieldHandling: 'COMPOUND', payoutFrequency: 'AT_MATURITY' }),
    ).expect(400);
    await createHolding(f, {
      kind: 'FUND',
      name: 'Fund',
      manualValue: 10_000,
      yieldHandling: 'PAYOUT',
      payoutAccountId: accountId,
    }).expect(400);
  });
});

describe('certificate compounding into its value', () => {
  it('adds each period to the holding and moves no cash', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(
      f,
      certificate({
        startDate: daysFromToday(-200),
        endDate: daysFromToday(165),
        payoutFrequency: 'QUARTERLY',
        yieldHandling: 'COMPOUND',
      }),
    ).expect(201);
    expect(created.body.yieldHandling).toBe('COMPOUND');
    expect(created.body.value).toBeGreaterThan(100_000 + 2_500 + 2_563);
    expect(created.body.certificate.payoutAmount).toBeNull();
    expect(created.body.profit).toBe(created.body.value - 100_000);
    expect(await f.balance(accountId)).toBe(100_000);
    const listed = await f.auth(http.get('/v1/holdings')).expect(200);
    expect(listed.body.summary.value).toBe(created.body.value);
    expect(listed.body.summary.monthlyFixedIncome).toBe(0);
  });

  it('lets redemption return the compounded amount', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(
      f,
      certificate({
        startDate: daysFromToday(-200),
        endDate: daysFromToday(165),
        payoutFrequency: 'QUARTERLY',
        yieldHandling: 'COMPOUND',
      }),
    ).expect(201);
    const id = created.body.id as string;
    const value = created.body.value as number;
    await f
      .auth(http.post(`/v1/holdings/${id}/redeem`))
      .send({ amount: value + 1, accountId })
      .expect(400);
    const redeemed = await f
      .auth(http.post(`/v1/holdings/${id}/redeem`))
      .send({ amount: value, accountId })
      .expect(201);
    expect(await f.balance(accountId)).toBe(100_000 + value);
    expect(redeemed.body.holding.profit).toBe(value - 100_000);
  });
});

describe('platform yield products', () => {
  it('compounds a daily rate and shows the platform', async () => {
    const { f } = await setup();
    const created = await createHolding(f, {
      kind: 'YIELD_PRODUCT',
      name: 'Cash yield',
      platform: 'Thndr',
      principal: 1_000_000,
      annualRateBp: 3650,
      startDate: daysFromToday(-3),
      payoutFrequency: 'DAILY',
    }).expect(201);
    expect(created.body).toMatchObject({
      kind: 'YIELD_PRODUCT',
      platform: 'Thndr',
      yieldHandling: 'COMPOUND',
      value: 1_003_003,
      profit: 3_003,
      costBasis: 1_000_000,
      valueSource: 'RATE',
    });
    expect(created.body.yieldProduct).toMatchObject({
      principal: 1_000_000,
      annualRateBp: 3650,
      payoutFrequency: 'DAILY',
      startDate: daysFromToday(-3),
    });
  });

  it('pays a monthly product to an account', async () => {
    const { f, accountId } = await setup();
    const created = await createHolding(f, {
      kind: 'YIELD_PRODUCT',
      name: 'Gold yield',
      principal: 120_000,
      annualRateBp: 1200,
      startDate: daysFromToday(-75),
      payoutFrequency: 'MONTHLY',
      yieldHandling: 'PAYOUT',
      payoutAccountId: accountId,
    }).expect(201);
    await backdateAutoSince(created.body.id as string, daysFromToday(-76));
    await f.auth(http.get('/v1/holdings')).expect(200);
    expect(await f.balance(accountId)).toBe(100_000 + 2 * 1_200);
  });

  it('rejects a daily payout, a yearly rate period and a start too far back', async () => {
    const { f, accountId } = await setup();
    const base = {
      kind: 'YIELD_PRODUCT',
      name: 'Cash yield',
      principal: 100_000,
      annualRateBp: 1000,
      startDate: daysFromToday(-3),
    };
    await createHolding(f, {
      ...base,
      payoutFrequency: 'DAILY',
      yieldHandling: 'PAYOUT',
      payoutAccountId: accountId,
    }).expect(400);
    await createHolding(f, { ...base, payoutFrequency: 'ANNUAL' }).expect(400);
    await createHolding(f, {
      ...base,
      payoutFrequency: 'MONTHLY',
      startDate: daysFromToday(-365 * 25),
    }).expect(400);
  });
});

describe('investment type catalogue', () => {
  it('is managed by admins with defaults and payout options, and every change is audited', async () => {
    const user = finance(http, (await signIn()).bearer);
    const admin = finance(http, (await signInAsAdmin()).bearer);
    const body = {
      kind: 'CERTIFICATE',
      nameAr: 'شهادة ادخار',
      nameEn: 'Savings certificate',
      defaultAnnualRateBp: 2700,
      payoutOptions: ['MONTHLY', 'AT_MATURITY'],
    };
    await user.auth(http.get('/v1/admin/investment-types')).expect(403);
    await user.auth(http.post('/v1/admin/investment-types')).send(body).expect(403);

    const created = await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send(body)
      .expect(201);
    expect(created.body).toMatchObject({
      kind: 'CERTIFICATE',
      defaultAnnualRateBp: 2700,
      payoutOptions: ['MONTHLY', 'AT_MATURITY'],
      active: true,
    });
    const id = created.body.id as string;

    await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send({ ...body, kind: 'GOLD', payoutOptions: ['MONTHLY'] })
      .expect(400);
    await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send({ ...body, payoutOptions: ['MONTHLY', 'MONTHLY'] })
      .expect(400);
    await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send({ ...body, kind: 'YIELD_PRODUCT', payoutOptions: ['ANNUAL'] })
      .expect(400);
    await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send({ ...body, defaultAnnualRateBp: 0 })
      .expect(400);

    const updated = await admin
      .auth(http.patch(`/v1/admin/investment-types/${id}`))
      .send({ defaultAnnualRateBp: null, payoutOptions: ['ANNUAL'], active: false })
      .expect(200);
    expect(updated.body).toMatchObject({
      defaultAnnualRateBp: null,
      payoutOptions: ['ANNUAL'],
      active: false,
    });

    const list = await admin.auth(http.get('/v1/admin/investment-types')).expect(200);
    expect(list.body.types).toContainEqual(expect.objectContaining({ id, active: false }));
    const userList = await user.auth(http.get('/v1/investment-types')).expect(200);
    expect(userList.body.types).toContainEqual(
      expect.objectContaining({ id, payoutOptions: ['ANNUAL'] }),
    );

    const audit = await admin.auth(http.get('/v1/admin/audit')).expect(200);
    const actions = (audit.body.items as { action: string }[]).map((entry) => entry.action);
    expect(actions).toEqual(
      expect.arrayContaining(['investmentType.create', 'investmentType.update']),
    );
  });

  it('only lets a holding use an active type of its kind, including the new kinds', async () => {
    const f = finance(http, (await signIn()).bearer);
    const admin = finance(http, (await signInAsAdmin()).bearer);
    const created = await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send({
        kind: 'YIELD_PRODUCT',
        nameAr: 'عائد يومي',
        nameEn: 'Daily yield',
        defaultAnnualRateBp: 2000,
        payoutOptions: ['DAILY', 'MONTHLY'],
      })
      .expect(201);
    const investmentTypeId = created.body.id as string;
    const product = {
      kind: 'YIELD_PRODUCT',
      name: 'Cash',
      principal: 50_000,
      annualRateBp: 2000,
      startDate: daysFromToday(-1),
      payoutFrequency: 'DAILY',
      investmentTypeId,
    };
    await createHolding(f, { ...product, kind: 'CERTIFICATE', endDate: daysFromToday(30) }).expect(
      400,
    );
    await createHolding(f, product).expect(201);
  });
});

describe('admin accounts get every premium feature', () => {
  it('lifts plan limits and shows the premium plan without a subscription', async () => {
    const free = finance(http, (await signIn()).bearer);
    const admin = finance(http, (await signInAsAdmin()).bearer);
    const asset = (name: string) => ({ kind: 'OTHER', name, manualValue: 1_000 });
    for (let index = 0; index < 5; index += 1) {
      await createHolding(free, asset(`Asset ${index}`)).expect(201);
      await createHolding(admin, asset(`Asset ${index}`)).expect(201);
    }
    const blocked = await createHolding(free, asset('One more')).expect(402);
    expect(blocked.body.error.code).toBe('PLAN_LIMIT_REACHED');
    await createHolding(admin, asset('One more')).expect(201);

    const plan = await admin.auth(http.get('/v1/subscription')).expect(200);
    expect(plan.body).toMatchObject({
      planCode: 'PREMIUM',
      status: 'ACTIVE',
      source: 'ADMIN',
      trialAvailable: false,
    });
    expect(plan.body.limits).toMatchObject({ holdings: null, exports: true, fullHistory: true });
    const regular = await free.auth(http.get('/v1/subscription')).expect(200);
    expect(regular.body.planCode).toBe('FREE');
  });

  it('opens premium-only features and goes away when the role is removed', async () => {
    const session = await signInAsAdmin('01088887777');
    const admin = finance(http, session.bearer);
    await admin.auth(http.get('/v1/exports/transactions?format=csv')).expect(200);
    await db.user.update({ where: { id: session.user.id }, data: { role: 'USER' } });
    const demoted = await admin.auth(http.get('/v1/subscription')).expect(200);
    expect(demoted.body.planCode).toBe('FREE');
  });
});

describe('accounts linked to another account', () => {
  async function accounts() {
    const f = finance(http, (await signIn()).bearer);
    const bank = await f.account({ name: 'Bank', kind: 'BANK', openingBalance: 1_000_000 });
    const instapay = await f.account({ name: 'InstaPay', kind: 'WALLET', openingBalance: 50_000 });
    return { f, bank, instapay };
  }

  it('leaves a linked account out of every total so the same money is not counted twice', async () => {
    const { f, bank, instapay } = await accounts();
    const before = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(before.body.summary.total).toBe(1_050_000);

    const linked = await f
      .auth(http.patch(`/v1/accounts/${instapay}`))
      .send({ linkedAccountId: bank })
      .expect(200);
    expect(linked.body).toMatchObject({
      linkedAccountId: bank,
      excludeFromTotal: true,
      balance: 50_000,
    });
    const after = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(after.body.summary.total).toBe(1_000_000);
    const worth = await f.auth(http.get('/v1/net-worth')).expect(200);
    expect(JSON.stringify(worth.body)).not.toContain('"InstaPay"');
    const cash = (worth.body.allocation as { class: string; total: number }[]).find(
      (entry) => entry.class === 'CASH_BANK',
    );
    expect(cash?.total).toBe(1_000_000);

    const unlinked = await f
      .auth(http.patch(`/v1/accounts/${instapay}`))
      .send({ linkedAccountId: null })
      .expect(200);
    expect(unlinked.body).toMatchObject({ linkedAccountId: null, excludeFromTotal: false });
    const restored = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(restored.body.summary.total).toBe(1_050_000);
  });

  it('can be linked when it is created', async () => {
    const { f, bank } = await accounts();
    const created = await f
      .auth(http.post('/v1/accounts'))
      .send({ name: 'Telda', kind: 'WALLET', openingBalance: 100, linkedAccountId: bank })
      .expect(201);
    expect(created.body).toMatchObject({ linkedAccountId: bank, excludeFromTotal: true });
  });

  it('rejects links to itself, to another user, to a linked account and across currencies', async () => {
    const { f, bank, instapay } = await accounts();
    const other = finance(http, (await signIn('01033334444')).bearer);
    const foreign = await other.account({ kind: 'BANK' });
    const usd = await f.account({ kind: 'BANK', currency: 'USD' });
    const patch = (id: string, linkedAccountId: string) =>
      f.auth(http.patch(`/v1/accounts/${id}`)).send({ linkedAccountId });
    await patch(instapay, instapay).expect(400);
    await patch(instapay, foreign).expect(404);
    await patch(instapay, usd).expect(400);
    await patch(instapay, bank).expect(200);
    const third = await f.account({ name: 'Wallet', kind: 'WALLET' });
    await patch(third, instapay).expect(400);
    await patch(bank, third).expect(400);
  });
});
