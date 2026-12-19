import { describe, expect, it, vi } from 'vitest';
import { setTimeout as delay } from 'node:timers/promises';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, container, signIn, refreshSession } = useTestApp();
const due = () => dateKey(addLocalDays(startOfToday(), 5));

describe('financial review currency and snapshot regressions', () => {
  it('keeps EGP holdings and foreign liabilities separate from the profile currency', async () => {
    const session = await signIn();
    await http
      .patch('/v1/me')
      .set('Authorization', session.bearer)
      .send({ currency: 'USD' })
      .expect(200);
    const { bearer } = await refreshSession(session.refreshToken);
    const f = finance(http, bearer);
    await f.account({ currency: 'USD', openingBalance: 100_000 });
    await f.account({ currency: 'EGP', openingBalance: 40_000 });
    await f.account({ currency: 'EGP', openingBalance: -5_000 });
    const holding = await f
      .auth(http.post('/v1/holdings'))
      .send({ kind: 'OTHER', name: 'Asset', manualValue: 20_000 })
      .expect(201);
    expect(holding.body.currency).toBe('EGP');
    const person = await f.person();
    await f.debt(person, { direction: 'LENT', currency: 'EGP', amount: 3_000 });
    const debt = await f.debt(person, { direction: 'BORROWED', currency: 'EGP', amount: 9_000 });
    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 2_000 })
      .expect(201);
    const plan = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'INSTALLMENT',
        name: 'Plan',
        currency: 'EGP',
        amount: 1_000,
        frequency: 'MONTHLY',
        nextDueDate: due(),
        totalInstallments: 3,
      })
      .expect(201);

    const { body } = await f.auth(http.get('/v1/net-worth')).expect(200);
    expect(body).toMatchObject({
      currency: 'USD',
      assetsTotal: 100_000,
      liabilitiesTotal: 0,
      netWorth: 100_000,
    });
    expect(body.otherCurrencies).toEqual([{ currency: 'EGP', total: 63_000 }]);
    expect(body.otherCurrencyLiabilities).toEqual([
      {
        currency: 'EGP',
        total: 15_000,
        items: expect.arrayContaining([
          expect.objectContaining({ kind: 'OVERDRAFT', amount: 5_000 }),
          expect.objectContaining({ kind: 'DEBT', sourceId: debt.id, amount: 7_000 }),
          expect.objectContaining({ kind: 'INSTALLMENT', sourceId: plan.body.id, amount: 3_000 }),
        ]),
      },
    ]);
  });

  it('reads accounts, debts and installments from the same repeatable-read snapshot', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const person = await f.person();
    const debt = await f.debt(person, { direction: 'BORROWED', amount: 10_000 });
    const plan = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'INSTALLMENT',
        name: 'Plan',
        amount: 1_000,
        frequency: 'MONTHLY',
        nextDueDate: due(),
        totalInstallments: 3,
      })
      .expect(201);
    const list = container.accounts.list;
    const spy = vi.spyOn(container.accounts, 'list').mockImplementationOnce(async (...args) => {
      const result = await list(...args);
      await db.$transaction([
        db.account.update({ where: { id: accountId }, data: { openingBalance: 200_000n } }),
        db.debt.update({ where: { id: debt.id }, data: { amount: 20_000n } }),
        db.recurringPayment.update({ where: { id: plan.body.id }, data: { amount: 2_000n } }),
      ]);
      return result;
    });
    try {
      const before = await container.netWorth.position(user.id, new Date());
      expect(before).toMatchObject({
        assetsTotal: 100_000,
        liabilitiesTotal: 13_000,
        netWorth: 87_000,
      });
      const after = await container.netWorth.position(user.id, new Date());
      expect(after).toMatchObject({
        assetsTotal: 200_000,
        liabilitiesTotal: 26_000,
        netWorth: 174_000,
      });
    } finally {
      spy.mockRestore();
    }
  });

  it('does not clamp a market valuation at the input ceiling', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    await db.priceQuote.create({
      data: {
        kind: 'STOCK',
        symbol: 'COMI',
        price: 100_000_000_000n,
        asOf: new Date(),
        source: 'test',
      },
    });
    const created = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'STOCK',
        symbol: 'COMI',
        quantity: '20',
        totalCost: 1_000,
      })
      .expect(201);
    expect(created.body.value).toBe(2_000_000_000_000);
    const state = await container.netWorth.position(user.id, new Date());
    expect(state.assetsTotal).toBe(2_000_000_000_000);
  });

  it('rejects a valuation outside the exact JSON integer range', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'STOCK',
        symbol: 'COMI',
        quantity: '1000000',
        totalCost: 1,
      })
      .expect(201);
    await db.priceQuote.create({
      data: {
        kind: 'STOCK',
        symbol: 'COMI',
        price: 100_000_000_000n,
        asOf: new Date(),
        source: 'test',
      },
    });
    await expect(container.netWorth.position(user.id, new Date())).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { reason: 'VALUE_OUT_OF_RANGE' },
    });
  });

  it('rolls back holding changes whose valuations cannot be represented', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    await db.priceQuote.create({
      data: {
        kind: 'STOCK',
        symbol: 'COMI',
        price: 100_000_000_000n,
        asOf: new Date(),
        source: 'test',
      },
    });
    const create = (quantity: string) =>
      f
        .auth(http.post('/v1/holdings'))
        .send({ kind: 'STOCK', symbol: 'COMI', quantity, totalCost: 1 });
    await create('1000000').expect(400);
    expect(await db.holding.count({ where: { userId: user.id } })).toBe(0);
    const holding = await create('1').expect(201);
    await f
      .auth(http.post(`/v1/holdings/${holding.body.id}/buy`))
      .send({ quantity: '1000000', totalAmount: 1 })
      .expect(400);
    const stored = await db.holding.findUniqueOrThrow({ where: { id: holding.body.id } });
    expect(stored.quantity).toBe(100_000_000n);
    expect(await db.holdingTrade.count({ where: { holdingId: stored.id } })).toBe(1);
  });
});

describe('profile currency changes', () => {
  it.each(['budget', 'goal', 'split', 'plan', 'holding', 'snapshot'] as const)(
    'guards changes when a %s depends on the profile currency',
    async (kind) => {
      const { bearer, user } = await signIn();
      const userId = user.id;
      switch (kind) {
        case 'budget':
          await db.budget.create({
            data: { userId, name: 'Budget', amount: 100n, period: 'MONTHLY' },
          });
          break;
        case 'goal':
          await db.goal.create({
            data: { userId, name: 'Goal', icon: 'target', tone: 'green', targetAmount: 100n },
          });
          break;
        case 'split':
          await db.splitBill.create({
            data: {
              userId,
              title: 'Bill',
              occurredAt: new Date(),
              subtotal: 100n,
              total: 100n,
              taxBasisPoints: 0,
              serviceBasisPoints: 0,
              method: 'EQUAL',
              publicToken: userId,
            },
          });
          break;
        case 'plan':
          await db.planSettings.create({ data: { userId, expectedIncome: 100n } });
          break;
        case 'holding':
          await db.holding.create({
            data: { userId, kind: 'OTHER', name: 'Asset', manualValue: 100n },
          });
          break;
        case 'snapshot':
          await db.netWorthSnapshot.create({
            data: {
              userId,
              day: new Date('2026-01-01'),
              netWorth: 100n,
              assets: 100n,
              liabilities: 0n,
            },
          });
          break;
      }
      const update = (currency: string) =>
        http.patch('/v1/me').set('Authorization', bearer).send({ currency });
      await update('EGP').expect(200);
      const refused = await update('USD').expect(409);
      expect(refused.body.error.details.reason).toBe('CURRENCY_IN_USE');
      await http
        .post('/v1/me/onboarding')
        .set('Authorization', bearer)
        .send({ name: 'User', currency: 'USD', salaryDay: 1 })
        .expect(409);
      expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).currency).toBe('EGP');
    },
  );

  it('allows a change when existing accounts and debts retain their own currencies', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    await f.account({ currency: 'EGP', openingBalance: 10_000 });
    const person = await f.person();
    await f.debt(person, { currency: 'EGP', direction: 'BORROWED', amount: 1_000 });
    await f.auth(http.patch('/v1/me')).send({ currency: 'USD' }).expect(200);
    const { body } = await f.auth(http.get('/v1/net-worth')).expect(200);
    expect(body.netWorth).toBe(0);
    expect(body.otherCurrencies).toEqual([{ currency: 'EGP', total: 10_000 }]);
    expect(body.otherCurrencyLiabilities[0]).toMatchObject({ currency: 'EGP', total: 1_000 });
  });

  it('waits for a concurrent currency-dependent insert before checking the guard', async () => {
    const { user } = await signIn();
    let inserted!: () => void;
    let release!: () => void;
    const ready = new Promise<void>((resolve) => {
      inserted = resolve;
    });
    const hold = new Promise<void>((resolve) => {
      release = resolve;
    });
    const writer = db.$transaction(async (tx) => {
      await tx.goal.create({
        data: {
          userId: user.id,
          name: 'Goal',
          icon: 'target',
          tone: 'green',
          targetAmount: 100n,
        },
      });
      inserted();
      await hold;
    });
    await ready;
    const update = container.users.updateProfile(user.id, { currency: 'USD' });
    try {
      await delay(100);
    } finally {
      release();
    }
    await writer;
    await expect(update).rejects.toMatchObject({
      code: 'CONFLICT',
      details: { reason: 'CURRENCY_IN_USE' },
    });
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).currency).toBe('EGP');
  });
});
