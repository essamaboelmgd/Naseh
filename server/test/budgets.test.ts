import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  periodContaining,
  previousPeriod,
  previousWeek,
  startOfToday,
  weekContaining,
} from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

type Finance = ReturnType<typeof finance>;

async function setup() {
  const { bearer, user } = await signIn();
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 100_000_000 });
  return { f, cash, bearer, userId: user.id };
}

const createBudget = (f: Finance, body: Record<string, unknown>) =>
  f
    .auth(http.post('/v1/budgets'))
    .send({ name: 'ميزانية', amount: 100_000, period: 'MONTHLY', ...body });

async function foodBudget(f: Finance, extra: Record<string, unknown> = {}) {
  const response = await createBudget(f, {
    name: 'أكل',
    categoryIds: [await f.categoryId('food')],
    ...extra,
  }).expect(201);
  return response.body as { id: string };
}

describe('budget spending', () => {
  it('counts subcategories and refunds, and ignores excluded and foreign-currency spending', async () => {
    const { f, cash } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const food = await f.categoryId('food');
    const coffee = await f
      .auth(http.post('/v1/categories'))
      .send({ name: 'قهوة', kind: 'EXPENSE', icon: 'coffee', tone: 'amber', parentId: food })
      .expect(201);
    const budget = await foodBudget(f);

    await f.expense(cash, 20_000);
    await f
      .record({ type: 'EXPENSE', accountId: cash, amount: 5_000, categoryId: coffee.body.id })
      .expect(201);
    const dinner = await f.expense(cash, 30_000);
    await f
      .auth(http.post(`/v1/transactions/${dinner.id}/refund`))
      .send({ amount: 10_000 })
      .expect(201);
    await f.expense(cash, 99_999, 'food', { excludeFromStats: true });
    await f.expense(usd, 500, 'food');
    await f.expense(cash, 77_000, 'fun');

    const period = periodContaining(new Date());
    await f.expense(cash, 12_000, 'food', {
      occurredAt: new Date(previousPeriod(period).start.getTime() + 60_000).toISOString(),
    });

    const { body } = await f.auth(http.get('/v1/budgets')).expect(200);
    const daysLeft = daysBetween(startOfToday(), period.end);
    expect(body.budgets).toHaveLength(1);
    expect(body.budgets[0]).toMatchObject({
      id: budget.id,
      spent: 45_000,
      remaining: 55_000,
      percent: 45,
      status: 'ON_TRACK',
      daysLeft,
      dailyAllowance: Math.floor(55_000 / daysLeft),
      previousSpent: 12_000,
      range: { start: period.start.toISOString(), end: period.end.toISOString() },
    });
    expect(body.summary).toEqual({
      totalBudgeted: 100_000,
      totalSpent: 45_000,
      dailyAllowance: Math.floor(55_000 / daysLeft),
    });
  });

  it('moves from on track to near to over', async () => {
    const { f, cash } = await setup();
    const budget = await foodBudget(f);
    const statusAfter = async (amount: number) => {
      await f.expense(cash, amount);
      const response = await f.auth(http.get(`/v1/budgets/${budget.id}`)).expect(200);
      return response.body.budget as { status: string; percent: number; dailyAllowance: number };
    };

    expect(await statusAfter(79_000)).toMatchObject({ status: 'ON_TRACK', percent: 79 });
    expect(await statusAfter(1_000)).toMatchObject({ status: 'NEAR', percent: 80 });
    expect(await statusAfter(20_000)).toMatchObject({ status: 'NEAR', percent: 100 });
    expect(await statusAfter(5_000)).toMatchObject({
      status: 'OVER',
      percent: 105,
      dailyAllowance: 0,
    });
  });

  it('follows the salary day for monthly budgets', async () => {
    const { f, cash, bearer } = await setup();
    await http.patch('/v1/me').set('Authorization', bearer).send({ salaryDay: 25 }).expect(200);
    await foodBudget(f);
    await f.expense(cash, 1_000);
    const { body } = await f.auth(http.get('/v1/budgets')).expect(200);
    const period = periodContaining(new Date(), 25);
    expect(body.budgets[0].range.start).toBe(period.start.toISOString());
    expect(body.budgets[0].spent).toBe(1_000);
  });

  it('runs weekly budgets from Saturday', async () => {
    const { f, cash } = await setup();
    const response = await createBudget(f, {
      name: 'مواصلات',
      period: 'WEEKLY',
      categoryIds: [await f.categoryId('transport')],
    }).expect(201);
    const week = weekContaining(new Date());
    await f.expense(cash, 4_000, 'transport');
    await f.expense(cash, 7_000, 'transport', {
      occurredAt: new Date(previousWeek(week).start.getTime() + 60_000).toISOString(),
    });

    const { body } = await f.auth(http.get(`/v1/budgets/${response.body.id}`)).expect(200);
    expect(body.budget).toMatchObject({
      period: 'WEEKLY',
      spent: 4_000,
      previousSpent: 7_000,
      range: { start: week.start.toISOString(), end: week.end.toISOString() },
    });
    expect(body.history).toHaveLength(6);
    expect(body.history.at(-1)).toMatchObject({ start: week.start.toISOString(), spent: 4_000 });
    expect(body.history.at(-2)).toMatchObject({ spent: 7_000, amount: 100_000 });
  });

  it('counts transfer fees only when the fees category is in the budget', async () => {
    const { f, cash } = await setup();
    const wallet = await f.account({ kind: 'WALLET' });
    const withFees = await createBudget(f, { categoryIds: [await f.categoryId('fees')] }).expect(
      201,
    );
    const withoutFees = await foodBudget(f);
    await f
      .record({ type: 'TRANSFER', accountId: cash, toAccountId: wallet, amount: 50_000, fee: 150 })
      .expect(201);

    const { body } = await f.auth(http.get('/v1/budgets')).expect(200);
    const spent = (id: string) =>
      body.budgets.find((entry: { id: string }) => entry.id === id).spent as number;
    expect(spent(withFees.body.id)).toBe(150);
    expect(spent(withoutFees.id)).toBe(0);
  });

  it('lists the latest matching transactions on the detail', async () => {
    const { f, cash } = await setup();
    const budget = await foodBudget(f);
    const lunch = await f.expense(cash, 8_000);
    await f.expense(cash, 99_999, 'food', { excludeFromStats: true });
    await f.expense(cash, 3_000, 'fun');
    await f
      .auth(http.post(`/v1/transactions/${lunch.id}/refund`))
      .send({ amount: 2_000 })
      .expect(201);

    const { body } = await f.auth(http.get(`/v1/budgets/${budget.id}`)).expect(200);
    expect(body.transactions.map((tx: { type: string }) => tx.type)).toEqual(['REFUND', 'EXPENSE']);
  });
});

describe('budget plan limit', () => {
  it('stops creating at the free plan quota and frees a slot when one is archived', async () => {
    const { f } = await setup();
    const plan = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const limit = (plan.limits as { budgets: number }).budgets;
    const categoryIds = [await f.categoryId('food')];

    const ids: string[] = [];
    for (let index = 0; index < limit; index++) {
      const response = await createBudget(f, { name: `ميزانية ${index}`, categoryIds }).expect(201);
      ids.push(response.body.id);
    }
    const refused = await createBudget(f, { categoryIds }).expect(402);
    expect(refused.body.error).toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
      details: { limit: 'budgets', max: limit },
    });

    await f
      .auth(http.patch(`/v1/budgets/${ids[0]}`))
      .send({ archived: true })
      .expect(200);
    await createBudget(f, { categoryIds }).expect(201);
    await f
      .auth(http.patch(`/v1/budgets/${ids[0]}`))
      .send({ archived: false })
      .expect(402);
  });
});

describe('budget validation and ownership', () => {
  it('refuses income categories, foreign categories and empty lists', async () => {
    const { f } = await setup();
    const other = await signIn('01022222222');
    const theirs = await finance(http, other.bearer).categoryId('food');

    const income = await createBudget(f, { categoryIds: [await f.categoryId('salary')] }).expect(
      400,
    );
    expect(income.body.error.details).toMatchObject({
      field: 'categoryIds',
      reason: 'KIND_MISMATCH',
    });
    await createBudget(f, { categoryIds: [theirs] }).expect(404);
    await createBudget(f, { categoryIds: [] }).expect(400);
    await createBudget(f, { categoryIds: [await f.categoryId('food')], amount: 0 }).expect(400);
    await createBudget(f, { categoryIds: [await f.categoryId('food')], name: 'x' }).expect(400);
    await createBudget(f, { categoryIds: [await f.categoryId('food')], alertPercent: 0 }).expect(
      400,
    );
  });

  it('keeps budgets private to their owner', async () => {
    const { f } = await setup();
    const budget = await foodBudget(f);
    const other = finance(http, (await signIn('01022222222')).bearer);

    await other.auth(http.get(`/v1/budgets/${budget.id}`)).expect(404);
    await other
      .auth(http.patch(`/v1/budgets/${budget.id}`))
      .send({ name: 'سرقة' })
      .expect(404);
    await other.auth(http.delete(`/v1/budgets/${budget.id}`)).expect(404);
    const list = await other.auth(http.get('/v1/budgets')).expect(200);
    expect(list.body.budgets).toEqual([]);
  });

  it('updates, archives and deletes', async () => {
    const { f } = await setup();
    const budget = await foodBudget(f);
    const groceries = await f.categoryId('groceries');

    const updated = await f
      .auth(http.patch(`/v1/budgets/${budget.id}`))
      .send({
        name: 'السوق',
        amount: 250_000,
        period: 'WEEKLY',
        categoryIds: [groceries],
        alertPercent: 90,
      })
      .expect(200);
    expect(updated.body).toMatchObject({
      name: 'السوق',
      amount: 250_000,
      period: 'WEEKLY',
      alertPercent: 90,
    });
    expect(updated.body.categories.map((c: { key: string }) => c.key)).toEqual(['groceries']);

    await f
      .auth(http.patch(`/v1/budgets/${budget.id}`))
      .send({ archived: true })
      .expect(200);
    expect((await f.auth(http.get('/v1/budgets')).expect(200)).body.budgets).toHaveLength(0);
    const all = await f.auth(http.get('/v1/budgets?includeArchived=true')).expect(200);
    expect(all.body.budgets[0].archived).toBe(true);

    await f.auth(http.delete(`/v1/budgets/${budget.id}`)).expect(204);
    await f.auth(http.get(`/v1/budgets/${budget.id}`)).expect(404);
  });
});
