import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';

const { http, signIn, signInAsAdmin } = useTestApp();

describe('finance feedback', () => {
  it('links payment methods to one bank ledger while keeping wallets independent', async () => {
    const f = finance(http, (await signIn()).bearer);
    const bank = await f.account({ kind: 'BANK', openingBalance: 100_000 });
    const wallet = await f.account({ kind: 'WALLET', openingBalance: 20_000 });
    const other = finance(http, (await signIn('01033334444')).bearer);
    const create = (accountId: string) =>
      f
        .auth(http.post('/v1/payment-methods'))
        .send({ accountId, name: 'InstaPay', institution: 'instapay' });
    const method = await create(bank).expect(201);
    await create(wallet).expect(400);
    await create(await other.account({ kind: 'BANK' })).expect(404);
    await other.auth(http.delete(`/v1/payment-methods/${method.body.id}`)).expect(404);
    const methods = await f.auth(http.get('/v1/payment-methods')).expect(200);
    expect(methods.body.paymentMethods).toEqual([method.body]);
    await f.expense(method.body.accountId as string, 999);
    expect(await f.balance(bank)).toBe(99_001);
    expect(await f.balance(wallet)).toBe(20_000);
    const accounts = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(accounts.body.summary.total).toBe(119_001);
    await f
      .auth(http.patch(`/v1/accounts/${bank}`))
      .send({ kind: 'WALLET' })
      .expect(409);
    await f
      .auth(http.patch(`/v1/accounts/${bank}`))
      .send({ archived: true })
      .expect(200);
    expect((await f.auth(http.get('/v1/payment-methods')).expect(200)).body.paymentMethods).toEqual(
      [],
    );
    await f
      .auth(http.patch(`/v1/accounts/${bank}`))
      .send({ archived: false })
      .expect(200);
    await f.auth(http.delete(`/v1/payment-methods/${method.body.id}`)).expect(204);
    expect(await f.balance(bank)).toBe(99_001);
  });

  it('reorders all active accounts atomically and appends new and restored accounts', async () => {
    const f = finance(http, (await signIn()).bearer);
    const a = await f.account();
    const b = await f.account();
    const order = (accountIds: string[]) =>
      f.auth(http.put('/v1/accounts/order')).send({ accountIds });
    await order([b, a]).expect(200);
    await order([a, a]).expect(400);
    await order([a, randomUUID()]).expect(400);
    await order([a]).expect(400);
    const c = await f.account();
    const ids = async () =>
      (await f.auth(http.get('/v1/accounts')).expect(200)).body.accounts.map(
        (account: { id: string }) => account.id,
      ) as string[];
    expect(await ids()).toEqual([b, a, c]);
    await f
      .auth(http.patch(`/v1/accounts/${b}`))
      .send({ archived: true })
      .expect(200);
    await order([c, a]).expect(200);
    await f
      .auth(http.patch(`/v1/accounts/${b}`))
      .send({ archived: false })
      .expect(200);
    expect(await ids()).toEqual([c, a, b]);
  });

  it('validates custom plan percentages and allocates every piastre including rounding', async () => {
    const f = finance(http, (await signIn()).bearer);
    const patch = (body: object) => f.auth(http.patch('/v1/plan')).send(body);
    await patch({
      expectedIncome: 101,
      allocation: { essentials: 0, wants: 40, savings: 60 },
      investmentPercent: 50,
    }).expect(200);
    await patch({ allocation: { essentials: 20, wants: 20, savings: 20 } }).expect(400);
    await patch({ investmentPercent: 101 }).expect(400);
    await patch({ allocation: { essentials: 50.5, wants: 19.5, savings: 30 } }).expect(400);
    const response = await f.auth(http.get('/v1/plan')).expect(200);
    expect(response.body.buckets).toEqual([
      expect.objectContaining({ key: 'ESSENTIALS', planned: 0 }),
      expect.objectContaining({ key: 'WANTS', planned: 40 }),
      expect.objectContaining({ key: 'SAVINGS', planned: 61 }),
    ]);
    expect(response.body.investment).toEqual({
      source: 'SAVINGS_SHARE',
      percentOfSavings: 50,
      planned: 30,
      remainingSavings: 31,
      split: [],
    });
    const saved = await patch({
      strategy: 'RULE_50_30_20',
      allocation: { essentials: 0, wants: 40, savings: 60 },
      investmentPercent: 50,
      emergencyMonths: 8,
    }).expect(200);
    expect(saved.body.settings).toMatchObject({
      allocation: { essentials: 0, wants: 40, savings: 60 },
      investmentPercent: 50,
      emergencyMonths: 8,
    });
    const reset = await patch({ allocation: null }).expect(200);
    expect(reset.body.settings.allocation).toBeNull();
    expect(reset.body.buckets[0].percent).toBe(50);
  });

  it('records actual fund yields once, moves cash only and requires a confirmed reinvestment value', async () => {
    const f = finance(http, (await signIn()).bearer);
    const accountId = await f.account({ kind: 'BANK', openingBalance: 100_000 });
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({ kind: 'FUND', name: 'Fund', manualValue: 25_001, totalCost: 25_000 })
      .expect(201);
    const id = created.body.id as string;
    const key = randomUUID();
    const payout = () =>
      f
        .auth(http.post(`/v1/holdings/${id}/yields`))
        .set('Idempotency-Key', key)
        .send({ disposition: 'CASH', amount: 123, accountId });
    await payout().expect(201);
    await payout().expect(201);
    expect(await f.balance(accountId)).toBe(100_123);
    await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({ disposition: 'REINVESTED', amount: 75 })
      .expect(400);
    const reinvest = await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({ disposition: 'REINVESTED', amount: 75, manualValue: 25_076 })
      .expect(201);
    expect(reinvest.body.holding).toMatchObject({
      value: 25_076,
      cashYield: 123,
      reinvestedYield: 75,
      costBasis: 25_000,
    });
    expect(reinvest.body.yields).toHaveLength(2);
    expect(await f.balance(accountId)).toBe(100_123);
    await f.auth(http.delete(`/v1/holdings/${id}`)).expect(409);
    await f.auth(http.delete(`/v1/accounts/${accountId}`)).expect(409);
    const worth = await f.auth(http.get('/v1/net-worth')).expect(200);
    expect(worth.body.assetsTotal).toBe(125_199);
  });

  it('lets admins maintain labels with immutable calculation kinds', async () => {
    const f = finance(http, (await signIn()).bearer);
    const admin = finance(http, (await signInAsAdmin()).bearer);
    const body = { kind: 'FUND', nameAr: 'صندوق دخل', nameEn: 'Income fund' };
    await f.auth(http.post('/v1/admin/investment-types')).send(body).expect(403);
    const created = await admin
      .auth(http.post('/v1/admin/investment-types'))
      .send(body)
      .expect(201);
    const investmentTypeId = created.body.id as string;
    const fund = { kind: 'FUND', name: 'Fund', manualValue: 25_001, investmentTypeId };
    await f
      .auth(http.post('/v1/holdings'))
      .send({ ...fund, kind: 'OTHER' })
      .expect(400);
    const holding = await f.auth(http.post('/v1/holdings')).send(fund).expect(201);
    await admin
      .auth(http.patch(`/v1/admin/investment-types/${investmentTypeId}`))
      .send({ kind: 'OTHER' })
      .expect(400);
    await admin
      .auth(http.patch(`/v1/admin/investment-types/${investmentTypeId}`))
      .send({ active: false, nameEn: 'Renamed' })
      .expect(200);
    await f.auth(http.post('/v1/holdings')).send(fund).expect(400);
    const list = await f.auth(http.get('/v1/investment-types')).expect(200);
    expect(list.body.types).toContainEqual(
      expect.objectContaining({ id: investmentTypeId, active: false, nameEn: 'Renamed' }),
    );
    const existing = await f.auth(http.get(`/v1/holdings/${holding.body.id}`)).expect(200);
    expect(existing.body.holding.investmentTypeId).toBe(investmentTypeId);
  });

  it('distinguishes scheduled certificate interest from actual receipts and rejects a foreign payout account', async () => {
    const f = finance(http, (await signIn()).bearer);
    const other = finance(http, (await signIn('01033334444')).bearer);
    const accountId = await f.account({ kind: 'BANK', openingBalance: 100_000 });
    const foreignId = await f.account({ kind: 'BANK', currency: 'USD' });
    const otherId = await other.account({ kind: 'BANK' });
    const today = startOfToday();
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'CERTIFICATE',
        name: 'Certificate',
        principal: 150_000,
        annualRateBp: 2700,
        startDate: dateKey(addLocalDays(today, -90)),
        endDate: dateKey(addLocalDays(today, 275)),
        payoutFrequency: 'MONTHLY',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      value: 150_000,
      profit: 0,
      cashYield: 0,
      certificate: { paidInterest: 0, scheduledPaidInterest: expect.any(Number) },
    });
    expect(created.body.certificate.scheduledPaidInterest).toBeGreaterThan(0);
    const payout = (account: string) =>
      f
        .auth(http.post(`/v1/holdings/${created.body.id}/yields`))
        .send({ disposition: 'CASH', amount: 125, accountId: account });
    await payout(foreignId).expect(400);
    await payout(otherId).expect(404);
    const result = await payout(accountId).expect(201);
    expect(result.body.holding).toMatchObject({
      value: 150_000,
      profit: 125,
      cashYield: 125,
      certificate: { paidInterest: 125 },
    });
    const account = await f.auth(http.get(`/v1/accounts/${accountId}`)).expect(200);
    expect(account.body.account.balance).toBe(100_125);
    expect(account.body.history.at(-1).balance).toBe(100_125);
    expect(account.body.history.at(-2).balance).toBe(100_000);
  });

  it('redeems actual certificate principal exactly once, including an early redemption loss and later interest', async () => {
    const f = finance(http, (await signIn()).bearer);
    const other = finance(http, (await signIn('01033334444')).bearer);
    const accountId = await f.account({ kind: 'BANK', openingBalance: 100_000 });
    const usd = await f.account({ kind: 'BANK', currency: 'USD' });
    const today = startOfToday();
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'CERTIFICATE',
        name: 'Certificate',
        principal: 150_000,
        annualRateBp: 2700,
        startDate: dateKey(addLocalDays(today, -90)),
        endDate: dateKey(addLocalDays(today, 275)),
        payoutFrequency: 'MONTHLY',
      })
      .expect(201);
    const id = created.body.id as string;
    const redeem = (body: object, key = randomUUID()) =>
      f
        .auth(http.post(`/v1/holdings/${id}/redeem`))
        .set('Idempotency-Key', key)
        .send(body);
    const receipt = { amount: 149_001, accountId };
    await redeem({ ...receipt, amount: 150_001 }).expect(400);
    await redeem({ ...receipt, accountId: usd }).expect(400);
    await redeem({ ...receipt, accountId: await other.account({ kind: 'BANK' }) }).expect(404);
    await redeem({ ...receipt, occurredAt: addLocalDays(today, -100).toISOString() }).expect(400);
    await other
      .auth(http.post(`/v1/holdings/${id}/redeem`))
      .send(receipt)
      .expect(404);
    expect(await f.balance(accountId)).toBe(100_000);
    const [first, second] = await Promise.all([redeem(receipt), redeem(receipt)]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    const redeemed = first.status === 201 ? first : second;
    expect(redeemed.body.holding).toMatchObject({
      closed: true,
      value: 0,
      cashYield: 0,
      realizedProfit: -999,
      profit: -999,
      redemption: { amount: 149_001, accountId, principalLoss: 999 },
      certificate: { status: 'REDEEMED', paidInterest: 0, unpaidInterest: 0, nextPayoutDate: null },
    });
    expect(await f.balance(accountId)).toBe(249_001);
    await f
      .auth(http.patch(`/v1/holdings/${id}`))
      .send({ closed: false })
      .expect(409);
    await f.auth(http.delete(`/v1/holdings/${id}`)).expect(409);
    await f.auth(http.delete(`/v1/accounts/${accountId}`)).expect(409);
    const payout = await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({ disposition: 'CASH', amount: 122, accountId })
      .expect(201);
    expect(payout.body.holding).toMatchObject({
      value: 0,
      cashYield: 122,
      realizedProfit: -877,
      certificate: { paidInterest: 122 },
    });
    const corrected = await f
      .auth(http.post(`/v1/holdings/${id}/yields/${payout.body.yields[0].id}/correct`))
      .send({ disposition: 'CASH', amount: 112, accountId })
      .expect(200);
    expect(corrected.body.holding).toMatchObject({
      value: 0,
      cashYield: 112,
      realizedProfit: -887,
      certificate: { paidInterest: 112 },
    });
    const account = await f.auth(http.get(`/v1/accounts/${accountId}`)).expect(200);
    expect(account.body.account.balance).toBe(249_113);
    expect(account.body.history.at(-2).balance).toBe(100_000);
    expect(account.body.history.at(-1).balance).toBe(249_113);
    expect((await f.auth(http.get('/v1/net-worth')).expect(200)).body.assetsTotal).toBe(249_113);

    await other.auth(http.delete(`/v1/holdings/${id}/redemption`)).expect(404);
    const reopened = await f.auth(http.delete(`/v1/holdings/${id}/redemption`)).expect(200);
    expect(reopened.body.holding).toMatchObject({
      closed: false,
      redemption: null,
      certificate: { status: 'ACTIVE', paidInterest: 112 },
    });
    expect(await f.balance(accountId)).toBe(100_112);
    await f.auth(http.delete(`/v1/holdings/${id}/redemption`)).expect(404);
    await redeem(receipt).then((response) => {
      expect(response.status).toBe(201);
    });
    expect(await f.balance(accountId)).toBe(249_113);
  });

  it('replays a maturity redemption without a second principal credit', async () => {
    const f = finance(http, (await signIn()).bearer);
    const accountId = await f.account({ kind: 'BANK', openingBalance: 950 });
    const today = startOfToday();
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'CERTIFICATE',
        name: 'Matured',
        principal: 12_345,
        annualRateBp: 1800,
        startDate: dateKey(addLocalDays(today, -365)),
        endDate: dateKey(today),
        payoutFrequency: 'AT_MATURITY',
      })
      .expect(201);
    const key = randomUUID();
    const request = () =>
      f
        .auth(http.post(`/v1/holdings/${created.body.id}/redeem`))
        .set('Idempotency-Key', key)
        .send({ amount: 12_345, accountId });
    const first = await request().expect(201);
    const replay = await request().expect(201);
    expect(replay.body).toEqual(first.body);
    expect(first.body.holding).toMatchObject({
      value: 0,
      realizedProfit: 0,
      certificate: { paidInterest: 0 },
      redemption: { principalLoss: 0 },
    });
    expect(await f.balance(accountId)).toBe(13_295);
  });

  it('corrects and voids cash distributions across accounts and dates atomically', async () => {
    const f = finance(http, (await signIn()).bearer);
    const other = finance(http, (await signIn('01033334444')).bearer);
    const a = await f.account({ kind: 'BANK', openingBalance: 10_000 });
    const b = await f.account({ kind: 'BANK', openingBalance: 20_000 });
    const yesterday = addLocalDays(startOfToday(), -1).toISOString();
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'STOCK',
        symbol: 'COMI',
        quantity: '1',
        totalCost: 500,
        boughtAt: addLocalDays(startOfToday(), -4).toISOString(),
      })
      .expect(201);
    const id = created.body.id as string;
    const payout = await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({ disposition: 'CASH', amount: 123, accountId: a, occurredAt: yesterday })
      .expect(201);
    const yieldId = payout.body.yields[0].id as string;
    const correct = (body: object, key = randomUUID()) =>
      f
        .auth(http.post(`/v1/holdings/${id}/yields/${yieldId}/correct`))
        .set('Idempotency-Key', key)
        .send(body);
    await correct({
      disposition: 'CASH',
      amount: 119,
      accountId: await other.account({ kind: 'BANK' }),
    }).expect(404);
    expect(await f.balance(a)).toBe(10_123);
    await f
      .auth(http.patch(`/v1/accounts/${a}`))
      .send({ archived: true })
      .expect(200);
    await correct({ disposition: 'CASH', amount: 124, accountId: a }).expect(200);
    expect(await f.balance(a)).toBe(10_124);
    const key = randomUUID();
    const body = {
      disposition: 'CASH',
      amount: 321,
      accountId: b,
      occurredAt: new Date().toISOString(),
    };
    const changed = await correct(body, key).expect(200);
    expect((await correct(body, key).expect(200)).body).toEqual(changed.body);
    expect(changed.body.yields).toEqual([
      expect.objectContaining({ id: yieldId, amount: 321, accountId: b }),
    ]);
    expect(await f.balance(a)).toBe(10_000);
    expect(await f.balance(b)).toBe(20_321);
    expect(
      (await f.auth(http.get(`/v1/accounts/${b}`)).expect(200)).body.history.at(-2).balance,
    ).toBe(20_000);
    const voidKey = randomUUID();
    const voidRequest = () =>
      f
        .auth(http.post(`/v1/holdings/${id}/yields/${yieldId}/void`))
        .set('Idempotency-Key', voidKey)
        .send({});
    const voided = await voidRequest().expect(200);
    expect((await voidRequest().expect(200)).body).toEqual(voided.body);
    expect(voided.body.holding.cashYield).toBe(0);
    expect(voided.body.yields).toEqual([]);
    expect(await f.balance(b)).toBe(20_000);
  });

  it('requires confirmed fund value for corrections and distinguishes its missing price provider', async () => {
    const f = finance(http, (await signIn()).bearer);
    const accountId = await f.account({ kind: 'BANK', openingBalance: 2000 });
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({ kind: 'FUND', name: 'Fund', manualValue: 5000, totalCost: 5000 })
      .expect(201);
    const id = created.body.id as string;
    expect(created.body).toMatchObject({
      priceStatus: 'MISSING_PROVIDER',
      valueSource: 'MANUAL',
      value: 5000,
      unitPrice: null,
    });
    const payout = await f
      .auth(http.post(`/v1/holdings/${id}/yields`))
      .send({ disposition: 'REINVESTED', amount: 95, manualValue: 5095 })
      .expect(201);
    const yieldId = payout.body.yields[0].id as string;
    const correct = (body: object) =>
      f.auth(http.post(`/v1/holdings/${id}/yields/${yieldId}/correct`)).send(body);
    await correct({ disposition: 'CASH', amount: 100, accountId }).expect(400);
    await correct({
      disposition: 'CASH',
      amount: 100,
      accountId: randomUUID(),
      manualValue: 5001,
    }).expect(404);
    expect(await f.balance(accountId)).toBe(2000);
    const unchanged = await f.auth(http.get(`/v1/holdings/${id}`)).expect(200);
    expect(unchanged.body.holding).toMatchObject({
      value: 5095,
      cashYield: 0,
      reinvestedYield: 95,
    });
    const corrected = await correct({
      disposition: 'CASH',
      amount: 100,
      accountId,
      manualValue: 5001,
    }).expect(200);
    expect(corrected.body.holding).toMatchObject({
      value: 5001,
      cashYield: 100,
      reinvestedYield: 0,
    });
    expect(await f.balance(accountId)).toBe(2100);
    const voidRequest = (body: object) =>
      f.auth(http.post(`/v1/holdings/${id}/yields/${yieldId}/void`)).send(body);
    await voidRequest({}).expect(400);
    const voided = await voidRequest({ manualValue: 5000 }).expect(200);
    expect(voided.body.holding).toMatchObject({ value: 5000, cashYield: 0, reinvestedYield: 0 });
    expect(await f.balance(accountId)).toBe(2000);
  });
});
