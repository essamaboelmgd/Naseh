import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

async function setup() {
  const { bearer } = await signIn();
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  return { f, cash };
}

type Finance = ReturnType<typeof finance>;

const split = (f: Finance, body: Record<string, unknown>) =>
  f.auth(http.post('/v1/splits')).send({ title: 'عشاء', method: 'EQUAL', ...body });

describe('a split the user paid from an account (M-01)', () => {
  it('takes the whole bill from the account and lends every other share', async () => {
    const { f, cash } = await setup();
    const mona = await f.person('منى');
    const created = await split(f, {
      subtotal: 90_000,
      accountId: cash,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى', personId: mona },
        { key: 'b', name: 'غريب' },
      ],
    }).expect(201);

    expect(await f.balance(cash)).toBe(1_000_000 - 90_000);
    const [, withPerson, stranger] = created.body.participants;
    expect(withPerson.debtId).not.toBeNull();
    expect(stranger.debtId).not.toBeNull();
    expect(stranger.personId).not.toBeNull();

    const list = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(list.body.totals.spending).toBe(30_000);
    const debts = await f.auth(http.get('/v1/debts')).expect(200);
    expect(debts.body.summary.lent).toBe(60_000);
    const people = await f.auth(http.get('/v1/people')).expect(200);
    expect(people.body.people.map((p: { name: string }) => p.name).sort()).toEqual(['غريب', 'منى']);
  });

  it('reuses a person with the same name only when asked to', async () => {
    const { f, cash } = await setup();
    const existing = await f.person('كريم');
    const participants = [
      { key: 'me', name: 'أنا', isMe: true },
      { key: 'a', name: 'كريم' },
    ];
    const reused = await split(f, {
      subtotal: 10_000,
      accountId: cash,
      participants,
      createPeople: true,
    }).expect(201);
    expect(reused.body.participants[1].personId).toBe(existing);
    const separate = await split(f, { subtotal: 10_000, accountId: cash, participants }).expect(
      201,
    );
    expect(separate.body.participants[1].personId).not.toBe(existing);
  });
});

describe('a split someone else paid (M-08)', () => {
  it('counts the own share as spending when it is repaid', async () => {
    const { f, cash } = await setup();
    const payer = await f.person('الشيف');
    const food = await f.categoryId('food');
    const created = await split(f, {
      subtotal: 90_000,
      categoryId: food,
      paidByMe: false,
      paidByPersonId: payer,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى' },
        { key: 'b', name: 'سامي' },
      ],
    }).expect(201);
    const debtId = created.body.participants[0].debtId as string;
    await f
      .auth(http.post(`/v1/debts/${debtId}/payments`))
      .send({ accountId: cash })
      .expect(201);

    expect(await f.balance(cash)).toBe(1_000_000 - 30_000);
    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.spending.total).toBe(30_000);
    const list = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(list.body.items[0]).toMatchObject({ type: 'EXPENSE', category: { id: food } });

    const payment = list.body.items[0].id as string;
    await f.auth(http.delete(`/v1/transactions/${payment}`)).expect(409);
  });
});

describe('very large bills (M-11)', () => {
  it('are refused instead of rounding the debts', async () => {
    const { f } = await setup();
    const response = await split(f, {
      method: 'ITEMS',
      items: [{ name: 'x', price: 1_000_000_000_000, quantity: 100, assignees: ['me', 'a'] }],
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى' },
      ],
    }).expect(400);
    expect(response.body.error.details.reason).toBe('TOO_LARGE');
  });
});

describe('concurrent debt payments (M-04)', () => {
  it('pay a debt only once', async () => {
    const { f, cash } = await setup();
    const person = await f.person();
    const debt = await f.debt(person, { direction: 'BORROWED', amount: 50_000 });
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        f
          .auth(http.post(`/v1/debts/${debt.id}/payments`))
          .send({ accountId: cash })
          .then((r) => r.status),
      ),
    );
    expect(results.filter((status) => status === 201)).toHaveLength(1);
    expect(await f.balance(cash)).toBe(1_000_000 - 50_000);
    const detail = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    expect(detail.body.paid).toBe(50_000);
  });
});

describe('deleting a debt or split that was repaid (M-16)', () => {
  it('refuses while repayments moved money, and keeps the received cash', async () => {
    const { f, cash } = await setup();
    const person = await f.person();
    const debt = await f.debt(person, { direction: 'LENT', amount: 100_000, accountId: cash });
    expect(await f.balance(cash)).toBe(900_000);
    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 30_000, accountId: cash })
      .expect(201);

    const refused = await f.auth(http.delete(`/v1/debts/${debt.id}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_PAYMENTS');
    expect(await f.balance(cash)).toBe(930_000);

    const detail = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    await f
      .auth(http.delete(`/v1/debts/${debt.id}/payments/${detail.body.payments[0].id}`))
      .expect(200);
    await f.auth(http.delete(`/v1/debts/${debt.id}`)).expect(204);
    expect(await f.balance(cash)).toBe(1_000_000);
  });

  it('refuses to delete a split once someone has paid their share back', async () => {
    const { f, cash } = await setup();
    const created = await split(f, {
      subtotal: 60_000,
      accountId: cash,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى' },
      ],
    }).expect(201);
    await f
      .auth(
        http.post(
          `/v1/splits/${created.body.id}/participants/${created.body.participants[1].id}/settle`,
        ),
      )
      .send({ accountId: cash })
      .expect(200);
    const refused = await f.auth(http.delete(`/v1/splits/${created.body.id}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_PAYMENTS');
    expect(await f.balance(cash)).toBe(1_000_000 - 30_000);
  });
});
