import { describe, expect, it } from 'vitest';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn, refreshSession } = useTestApp();

async function usdUser() {
  const session = await signIn();
  await http
    .patch('/v1/me')
    .set('Authorization', session.bearer)
    .send({ currency: 'USD' })
    .expect(200);
  const { bearer } = await refreshSession(session.refreshToken);
  const f = finance(http, bearer);
  const usd = await f.account({ name: 'دولار', openingBalance: 1_000_000 });
  const egp = await f.account({ name: 'جنيه', currency: 'EGP', openingBalance: 100_000_000 });
  return { f, usd, egp };
}

describe('features follow the main currency instead of assuming EGP (M-06)', () => {
  it('budgets count main-currency spending and ignore the rest', async () => {
    const { f, usd, egp } = await usdUser();
    await f.expense(usd, 30_000, 'food');
    await f.expense(egp, 90_000_000, 'food');
    const created = await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'أكل',
        amount: 40_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);
    expect(created.body).toMatchObject({ spent: 30_000, percent: 75, status: 'ON_TRACK' });
  });

  it('debt totals are in the main currency, other currencies are left out', async () => {
    const { f } = await usdUser();
    const person = await f.person();
    await f.debt(person, { direction: 'BORROWED', amount: 100_000, currency: 'USD' });
    await f.debt(person, { direction: 'BORROWED', amount: 5_000_000, currency: 'EGP' });
    const { body } = await f.auth(http.get('/v1/debts')).expect(200);
    expect(body.summary).toMatchObject({ currency: 'USD', borrowed: 100_000, net: -100_000 });
    const people = await f.auth(http.get('/v1/people')).expect(200);
    expect(people.body.people[0].balance).toMatchObject({ currency: 'USD', borrowed: 100_000 });
    expect(people.body.people[0].balance.otherCurrencies).toHaveLength(1);
  });

  it('the health score weighs main-currency debt against main-currency income', async () => {
    const { f, usd } = await usdUser();
    await f.income(usd, 200_000);
    const person = await f.person();
    await f.debt(person, { direction: 'BORROWED', amount: 100_000, currency: 'USD' });
    await f.debt(person, { direction: 'BORROWED', amount: 50_000_000, currency: 'EGP' });
    const { body } = await f.auth(http.get('/v1/health-score')).expect(200);
    const load = body.components.find((c: { key: string }) => c.key === 'DEBT_LOAD');
    expect(load.reason.code).toBe('LIGHT');
  });

  it('the recurring summary adds up main-currency payments only', async () => {
    const { f } = await usdUser();
    const make = (currency: string, amount: number) =>
      f
        .auth(http.post('/v1/recurring'))
        .send({
          kind: 'BILL',
          name: `فاتورة ${currency}`,
          amount,
          currency,
          frequency: 'MONTHLY',
          nextDueDate: dateKey(addLocalDays(startOfToday(), 3)),
        })
        .expect(201);
    await make('USD', 20_000);
    await make('EGP', 900_000);
    const { body } = await f.auth(http.get('/v1/recurring')).expect(200);
    expect(body.summary.monthlyTotal).toBe(20_000);
    const defaulted = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'BILL',
        name: 'بدون عملة',
        amount: 10_000,
        frequency: 'MONTHLY',
        nextDueDate: dateKey(addLocalDays(startOfToday(), 3)),
      })
      .expect(201);
    expect(defaulted.body.currency).toBe('USD');
  });

  it('splits are made in the main currency', async () => {
    const { f, usd, egp } = await usdUser();
    const body = {
      title: 'عشاء',
      method: 'EQUAL',
      subtotal: 9_000,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى' },
      ],
    };
    const refused = await f
      .auth(http.post('/v1/splits'))
      .send({ ...body, accountId: egp })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('CURRENCY_MISMATCH');
    const ok = await f
      .auth(http.post('/v1/splits'))
      .send({ ...body, accountId: usd })
      .expect(201);
    expect(ok.body.currency).toBe('USD');
    expect(await f.balance(usd)).toBe(1_000_000 - 9_000);
  });
});
