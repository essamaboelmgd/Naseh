import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

describe('institutions', () => {
  it('lists Egyptian banks and wallets publicly', async () => {
    const response = await http.get('/v1/institutions').expect(200);
    const codes = response.body.institutions.map((entry: { code: string }) => entry.code);
    expect(codes).toEqual(expect.arrayContaining(['nbe', 'cib', 'instapay', 'vodafone_cash']));
  });
});

describe('accounts', () => {
  it('gives every new user the default categories', async () => {
    const { bearer } = await signIn();
    const response = await http.get('/v1/categories').set('Authorization', bearer).expect(200);
    const keys = response.body.categories.map((c: { key: string }) => c.key);
    expect(keys).toEqual(expect.arrayContaining(['food', 'transport', 'salary', 'other_expense']));
    expect(response.body.categories.length).toBe(19);
  });

  it('adds accounts in the user currency and totals them by kind', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    await f.account({ name: 'المرتب', kind: 'BANK', institution: 'cib', openingBalance: 820_000 });
    await f.account({
      name: 'إنستاباي',
      kind: 'WALLET',
      institution: 'instapay',
      openingBalance: 980_000,
    });
    await f.account({ name: 'نقدي', openingBalance: 320_000 });
    await f.account({
      name: 'تحويشة',
      kind: 'SAVINGS',
      openingBalance: 100_000,
      excludeFromTotal: true,
    });
    await f.account({ name: 'Payoneer', kind: 'WALLET', currency: 'USD', openingBalance: 5_000 });

    const response = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(response.body.accounts).toHaveLength(5);
    expect(response.body.accounts[0]).toMatchObject({ currency: 'EGP', balance: 820_000 });
    expect(response.body.summary).toMatchObject({
      currency: 'EGP',
      total: 2_120_000,
      byKind: [
        { kind: 'BANK', total: 820_000 },
        { kind: 'WALLET', total: 980_000 },
        { kind: 'CASH', total: 320_000 },
      ],
      otherCurrencies: [{ currency: 'USD', total: 5_000 }],
    });
  });

  it('rejects an unknown institution and a malformed card number', async () => {
    const { bearer } = await signIn();
    await http
      .post('/v1/accounts')
      .set('Authorization', bearer)
      .send({ name: 'x', kind: 'BANK', institution: 'nowhere' })
      .expect(400);
    await http
      .post('/v1/accounts')
      .set('Authorization', bearer)
      .send({ name: 'x', kind: 'BANK', last4: '12a4' })
      .expect(400);
  });

  it('moves balances with expenses, income and transfers with a fee', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const bank = await f.account({ kind: 'BANK', openingBalance: 100_000 });
    const wallet = await f.account({ kind: 'WALLET', institution: 'instapay' });

    await f.expense(bank, 18_500);
    await f.income(bank, 1_200_000);
    await f
      .record({ type: 'TRANSFER', accountId: bank, toAccountId: wallet, amount: 200_000, fee: 500 })
      .expect(201);

    expect(await f.balance(bank)).toBe(100_000 - 18_500 + 1_200_000 - 200_500);
    expect(await f.balance(wallet)).toBe(200_000);

    const list = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(list.body.summary.changeThisPeriod).toBe(-18_500 + 1_200_000 - 500);
  });

  it('adjusts to the real balance without touching spending', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 50_000 });

    const adjusted = await f
      .auth(http.post(`/v1/accounts/${cash}/adjust`))
      .send({ balance: 42_000 })
      .expect(200);
    expect(adjusted.body.balance).toBe(42_000);
    expect(await f.balance(cash)).toBe(42_000);

    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.spending.total).toBe(0);
  });

  it('shows the balance for each of the last 30 days', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 100_000 });
    const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000).toISOString();
    await f.expense(cash, 30_000, 'food', { occurredAt: tenDaysAgo });

    const detail = await f.auth(http.get(`/v1/accounts/${cash}`)).expect(200);
    const history = detail.body.history as { balance: number }[];
    expect(history).toHaveLength(30);
    expect(history[0]?.balance).toBe(100_000);
    expect(history.at(-1)?.balance).toBe(70_000);
  });

  it('hides archived accounts and refuses new transactions on them', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const old = await f.account();
    await f
      .auth(http.patch(`/v1/accounts/${old}`))
      .send({ archived: true })
      .expect(200);

    const visible = await f.auth(http.get('/v1/accounts')).expect(200);
    expect(visible.body.accounts).toHaveLength(0);
    const all = await f.auth(http.get('/v1/accounts?includeArchived=true')).expect(200);
    expect(all.body.accounts[0].archived).toBe(true);

    const refused = await f
      .record({
        type: 'EXPENSE',
        accountId: old,
        amount: 100,
        categoryId: await f.categoryId('food'),
      })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('ARCHIVED');
  });

  it('refuses to delete an account that has transfers, so the other account keeps its balance', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const a = await f.account({ openingBalance: 10_000 });
    const b = await f.account({ openingBalance: 0 });
    await f.record({ type: 'TRANSFER', accountId: a, toAccountId: b, amount: 4_000 }).expect(201);

    const refused = await f.auth(http.delete(`/v1/accounts/${b}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_TRANSFERS');
    expect(await f.balance(a)).toBe(6_000);
    expect(await f.balance(b)).toBe(4_000);
  });

  it("never shows or changes another user's account", async () => {
    const owner = await signIn('01011111111');
    const other = await signIn('01022222222');
    const id = await finance(http, owner.bearer).account();

    await http.get(`/v1/accounts/${id}`).set('Authorization', other.bearer).expect(404);
    await http
      .patch(`/v1/accounts/${id}`)
      .set('Authorization', other.bearer)
      .send({ name: 'mine' })
      .expect(404);
    await http.delete(`/v1/accounts/${id}`).set('Authorization', other.bearer).expect(404);
  });
});
