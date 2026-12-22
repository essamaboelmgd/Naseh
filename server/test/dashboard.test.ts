import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  dateKey,
  periodContaining,
  previousPeriod,
  startOfToday,
} from '../src/lib/period.js';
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
    expect(body.net.total).toBe(1_200_000 - body.spending.total);

    expect(
      body.topCategories.map((entry: { category: { key: string } }) => entry.category.key),
    ).toEqual(['food', 'shopping', 'fees']);
    expect(body.topCategories[0].total).toBe(25_000);

    expect(body.daily.at(-1)).toMatchObject({
      spending: 45_100,
      income: 1_200_000,
      daySpending: 45_100,
      dayIncome: 1_200_000,
      dayNet: 1_154_900,
    });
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

describe('dashboard planning', () => {
  it('shows the next payments and the most used budgets', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 10_000_000 });
    const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));

    const dueDates = [30, 5, -2, 12, 8, 20, 1];
    for (const [index, days] of dueDates.entries()) {
      await f
        .auth(http.post('/v1/recurring'))
        .send({
          kind: 'BILL',
          name: `فاتورة ${index}`,
          amount: 10_000,
          frequency: 'MONTHLY',
          nextDueDate: inDays(days),
        })
        .expect(201);
    }
    const finished = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'INSTALLMENT',
        name: 'قسط منتهي',
        amount: 10_000,
        frequency: 'MONTHLY',
        nextDueDate: inDays(-10),
        totalInstallments: 1,
      })
      .expect(201);
    await f.auth(http.post(`/v1/recurring/${finished.body.id}/paid-outside`)).expect(201);

    const budget = async (name: string, key: string, amount: number) =>
      f
        .auth(http.post('/v1/budgets'))
        .send({ name, amount, period: 'MONTHLY', categoryIds: [await f.categoryId(key)] })
        .expect(201);
    await budget('أكل', 'food', 100_000);
    await budget('مواصلات', 'transport', 100_000);
    await budget('ترفيه', 'fun', 100_000);
    await f.expense(cash, 30_000, 'food');
    await f.expense(cash, 90_000, 'transport');

    const { body } = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(body.upcoming.map((item: { name: string }) => item.name)).toEqual([
      'فاتورة 2',
      'فاتورة 6',
      'فاتورة 1',
      'فاتورة 4',
      'فاتورة 3',
    ]);
    expect(body.upcoming[0].status).toBe('OVERDUE');
    expect(
      body.budgets.map((item: { name: string; percent: number }) => [item.name, item.percent]),
    ).toEqual([
      ['مواصلات', 90],
      ['أكل', 30],
      ['ترفيه', 0],
    ]);
  });

  it('is empty for a new user', async () => {
    const { bearer } = await signIn();
    const { body } = await http.get('/v1/dashboard').set('Authorization', bearer).expect(200);
    expect(body.upcoming).toEqual([]);
    expect(body.budgets).toEqual([]);
  });
});

describe('dashboard debts', () => {
  it('reports outstanding debts and never counts debt movements as spending or income', async () => {
    const { bearer } = await signIn('01022222222');
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 1_000_000 });
    const friend = await f.person();
    await f.debt(friend, { amount: 200_000, accountId: cash, dueAt: '2020-01-01' });
    await f.debt(friend, { direction: 'BORROWED', amount: 50_000, accountId: cash });

    const { body } = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(body.debts).toEqual({ lent: 200_000, borrowed: 50_000, net: 150_000, overdueCount: 1 });
    expect(body.spending.total).toBe(0);
    expect(body.income.total).toBe(0);
    expect(body.daily.at(-1)).toMatchObject({ spending: 0, income: 0 });
    expect(body.recent.map((t: { type: string }) => t.type).sort()).toEqual([
      'DEBT_IN',
      'DEBT_OUT',
    ]);
  });
});
