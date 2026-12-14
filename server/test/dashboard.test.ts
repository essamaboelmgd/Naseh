import { describe, expect, it } from 'vitest';
import { periodContaining, previousPeriod } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

describe('dashboard', () => {
  it('sums this month, compares with last month and ranks categories', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 5_000_000 });
    const wallet = await f.account({ kind: 'WALLET', institution: 'instapay' });
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const food = await f.categoryId('food');
    const coffee = await f
      .auth(http.post('/v1/categories'))
      .send({ name: 'قهوة', kind: 'EXPENSE', icon: 'coffee', tone: 'amber', parentId: food })
      .expect(201);

    const lastMonth = previousPeriod(periodContaining(new Date())).start;
    await f.expense(cash, 40_000, 'food', {
      occurredAt: new Date(lastMonth.getTime() + 60_000).toISOString(),
    });

    await f.expense(cash, 18_500, 'food');
    await f
      .record({ type: 'EXPENSE', accountId: cash, amount: 6_500, categoryId: coffee.body.id })
      .expect(201);
    const carrefour = await f.expense(cash, 30_000, 'shopping');
    await f
      .auth(http.post(`/v1/transactions/${carrefour.id}/refund`))
      .send({ amount: 10_000 })
      .expect(201);
    await f.income(cash, 1_200_000);
    await f.expense(cash, 99_999, 'fun', { excludeFromStats: true });
    await f.expense(usd, 500, 'fun');
    await f
      .auth(http.post(`/v1/accounts/${wallet}/adjust`))
      .send({ balance: 200_000 })
      .expect(200);
    await f
      .record({ type: 'TRANSFER', accountId: wallet, toAccountId: cash, amount: 100_000, fee: 100 })
      .expect(201);

    const response = await f.auth(http.get('/v1/dashboard')).expect(200);
    const body = response.body;

    expect(body.spending.total).toBe(18_500 + 6_500 + 30_000 - 10_000 + 100);
    expect(body.spending.previous).toBe(40_000);
    expect(body.spending.changePercent).toBe(Math.round(((45_100 - 40_000) / 40_000) * 100));
    expect(body.income.total).toBe(1_200_000);

    expect(
      body.topCategories.map((entry: { category: { key: string } }) => entry.category.key),
    ).toEqual(['food', 'shopping', 'fees']);
    expect(body.topCategories[0].total).toBe(25_000);

    expect(body.daily.at(-1)).toMatchObject({ spending: 45_100, income: 1_200_000 });
    expect(body.accounts.accounts).toHaveLength(3);
    expect(body.recent.length).toBeGreaterThan(0);
  });

  it('starts the month on the salary day', async () => {
    const { bearer } = await signIn();
    await http.patch('/v1/me').set('Authorization', bearer).send({ salaryDay: 25 }).expect(200);
    const response = await http.get('/v1/dashboard').set('Authorization', bearer).expect(200);
    expect(response.body.period.salaryDay).toBe(25);
    expect(new Date(response.body.period.end).getTime()).toBeGreaterThan(Date.now());
  });
});
