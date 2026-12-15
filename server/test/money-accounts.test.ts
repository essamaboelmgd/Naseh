import type { Prisma } from '../src/generated/prisma/client.js';
import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

describe('deleting an account that took part in a transfer (M-05)', () => {
  it('is refused, leaves both balances alone, and archiving still works', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const bank = await f.account({ name: 'بنك', openingBalance: 1_000_000 });
    const wallet = await f.account({ name: 'محفظة', openingBalance: 0 });
    await f
      .record({ type: 'TRANSFER', accountId: bank, toAccountId: wallet, amount: 400_000, fee: 500 })
      .expect(201);
    expect(await f.balance(bank)).toBe(599_500);

    const refused = await f.auth(http.delete(`/v1/accounts/${wallet}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_TRANSFERS');
    const refusedSource = await f.auth(http.delete(`/v1/accounts/${bank}`)).expect(409);
    expect(refusedSource.body.error.details.reason).toBe('HAS_TRANSFERS');

    expect(await f.balance(bank)).toBe(599_500);
    expect(await f.balance(wallet)).toBe(400_000);

    await f
      .auth(http.patch(`/v1/accounts/${wallet}`))
      .send({ archived: true })
      .expect(200);
    expect(await f.balance(bank)).toBe(599_500);
  });

  it('still deletes an account without transfers, with its transactions', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 50_000 });
    await f.expense(cash, 1_000);
    await f.auth(http.delete(`/v1/accounts/${cash}`)).expect(204);
    expect((await f.auth(http.get('/v1/transactions')).expect(200)).body.total).toBe(0);
  });
});

describe('unarchiving an account (M-07)', () => {
  it('counts against the plan account limit like creating one', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const free = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const limits = free.limits as Prisma.InputJsonObject;
    await db.plan.update({ where: { code: 'FREE' }, data: { limits: { ...limits, accounts: 2 } } });
    try {
      const old = await f.account({ name: 'قديم' });
      await f.account({ name: 'أ' });
      await f
        .auth(http.patch(`/v1/accounts/${old}`))
        .send({ archived: true })
        .expect(200);
      await f.account({ name: 'ب' });

      const refused = await f
        .auth(http.patch(`/v1/accounts/${old}`))
        .send({ archived: false })
        .expect(402);
      expect(refused.body.error.code).toBe('PLAN_LIMIT_REACHED');
    } finally {
      await db.plan.update({ where: { code: 'FREE' }, data: { limits } });
    }
  });
});

describe('adjusting a balance (M-04)', () => {
  it('lands on the target even when requests race', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 100_000 });
    const targets = [250_000, 250_000, 250_000, 250_000];
    await Promise.all(
      targets.map((balance) => f.auth(http.post(`/v1/accounts/${cash}/adjust`)).send({ balance })),
    );
    expect(await f.balance(cash)).toBe(250_000);
  });
});
