import { describe, expect, it } from 'vitest';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

async function setup() {
  const { bearer } = await signIn();
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  const friend = await f.person();
  return { f, cash, friend };
}

const dayKey = (offset: number) => dateKey(addLocalDays(startOfToday(), offset));

describe('recording debts', () => {
  it('lending from an account lowers its balance without counting as spending', async () => {
    const { f, cash, friend } = await setup();
    const budget = await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'كله',
        amount: 500_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);

    const debt = await f.debt(friend, { amount: 200_000, accountId: cash });
    expect(await f.balance(cash)).toBe(800_000);

    const detail = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    expect(detail.body).toMatchObject({
      direction: 'LENT',
      amount: 200_000,
      paid: 0,
      remaining: 200_000,
      status: 'OPEN',
      currency: 'EGP',
      person: { id: friend },
      account: { id: cash },
    });

    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.spending.total).toBe(0);
    expect(dashboard.body.income.total).toBe(0);
    expect(dashboard.body.topCategories).toEqual([]);
    expect(dashboard.body.debts).toEqual({
      lent: 200_000,
      borrowed: 0,
      net: 200_000,
      overdueCount: 0,
    });
    const budgets = await f.auth(http.get('/v1/budgets')).expect(200);
    expect(budgets.body.budgets[0]).toMatchObject({ id: budget.body.id, spent: 0 });
  });

  it('borrowing into an account raises the balance without counting as income', async () => {
    const { f, cash, friend } = await setup();
    await f.debt(friend, { direction: 'BORROWED', amount: 300_000, accountId: cash });
    expect(await f.balance(cash)).toBe(1_300_000);
    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.income.total).toBe(0);
    expect(dashboard.body.debts).toMatchObject({ lent: 0, borrowed: 300_000, net: -300_000 });
  });

  it('lists the movement in transactions with a debt reference but outside the totals', async () => {
    const { f, cash, friend } = await setup();
    await f.expense(cash, 10_000);
    const debt = await f.debt(friend, { amount: 50_000, accountId: cash });

    const page = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(page.body.total).toBe(2);
    expect(page.body.totals).toMatchObject({ spending: 10_000, income: 0, net: -10_000 });
    const movement = page.body.items.find((t: { type: string }) => t.type === 'DEBT_OUT');
    expect(movement).toMatchObject({
      amount: 50_000,
      debt: { id: debt.id, personName: 'أحمد', direction: 'LENT' },
    });
    const expense = page.body.items.find((t: { type: string }) => t.type === 'EXPENSE');
    expect(expense.debt).toBeNull();

    const onlyDebts = await f.auth(http.get('/v1/transactions?type=DEBT_OUT')).expect(200);
    expect(onlyDebts.body.total).toBe(1);
  });

  it('keeps debt movements out of /transactions editing', async () => {
    const { f, cash, friend } = await setup();
    await f.debt(friend, { accountId: cash });
    const movement = (await f.auth(http.get('/v1/transactions')).expect(200)).body.items[0];

    const removed = await f.auth(http.delete(`/v1/transactions/${movement.id}`)).expect(409);
    expect(removed.body.error.details).toMatchObject({ reason: 'MANAGED_BY_DEBT' });
    const edited = await f
      .auth(http.patch(`/v1/transactions/${movement.id}`))
      .send({ amount: 1 })
      .expect(400);
    expect(edited.body.error.details).toMatchObject({ field: 'type', reason: 'NOT_ALLOWED' });
    await f.record({ type: 'DEBT_OUT', accountId: cash, amount: 100 }).expect(400);

    const bulk = await f
      .auth(http.post('/v1/transactions/bulk-delete'))
      .send({ ids: [movement.id] })
      .expect(200);
    expect(bulk.body.count).toBe(0);
    expect(await f.balance(cash)).toBe(900_000);
  });

  it('refuses an account in another currency and defaults the currency to the account', async () => {
    const { f, friend } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const mismatch = await f
      .createDebt({ personId: friend, direction: 'LENT', accountId: usd, currency: 'EGP' })
      .expect(400);
    expect(mismatch.body.error.details).toMatchObject({
      field: 'accountId',
      reason: 'CURRENCY_MISMATCH',
    });

    const debt = await f.createDebt({ personId: friend, direction: 'LENT', accountId: usd });
    expect(debt.status).toBe(201);
    expect(debt.body.currency).toBe('USD');

    const payment = await f
      .auth(http.post(`/v1/debts/${debt.body.id}/payments`))
      .send({ amount: 100, accountId: await f.account() })
      .expect(400);
    expect(payment.body.error.details.reason).toBe('CURRENCY_MISMATCH');
  });

  it('validates the person, the amount and the dates', async () => {
    const { f, friend } = await setup();
    await f.createDebt({ personId: crypto.randomUUID(), direction: 'LENT' }).expect(404);
    await f.createDebt({ personId: friend, direction: 'LENT', amount: 0 }).expect(400);
    const future = await f
      .createDebt({
        personId: friend,
        direction: 'LENT',
        occurredAt: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      })
      .expect(400);
    expect(future.body.error.details.reason).toBe('FUTURE_DATE');
  });
});

describe('paying debts', () => {
  it('moves from partial to settled and returns money to the account', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 200_000, accountId: cash });

    const partial = await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 50_000, accountId: cash })
      .expect(201);
    expect(partial.body).toMatchObject({ paid: 50_000, remaining: 150_000, status: 'PARTIAL' });
    expect(partial.body.payments).toHaveLength(1);
    expect(await f.balance(cash)).toBe(850_000);

    const rest = await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ accountId: cash })
      .expect(201);
    expect(rest.body).toMatchObject({ paid: 200_000, remaining: 0, status: 'SETTLED' });
    expect(await f.balance(cash)).toBe(1_000_000);

    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({})
      .expect(409);
  });

  it('paying a borrowed debt takes money out of the account', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { direction: 'BORROWED', amount: 100_000, accountId: cash });
    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 60_000, accountId: cash })
      .expect(201);
    expect(await f.balance(cash)).toBe(1_000_000 + 100_000 - 60_000);
    const types = (await f.auth(http.get('/v1/transactions')).expect(200)).body.items.map(
      (t: { type: string }) => t.type,
    );
    expect(types.sort()).toEqual(['DEBT_IN', 'DEBT_OUT']);
  });

  it('refuses to pay more than what is left', async () => {
    const { f, friend } = await setup();
    const debt = await f.debt(friend, { amount: 100_000 });
    const over = await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 100_001 })
      .expect(400);
    expect(over.body.error.details).toMatchObject({
      field: 'amount',
      reason: 'ABOVE_REMAINING',
      max: 100_000,
    });
  });

  it('undoes a payment together with its transaction', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 100_000 });
    const paid = await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 100_000, accountId: cash })
      .expect(201);
    expect(await f.balance(cash)).toBe(1_100_000);

    const undone = await f
      .auth(http.delete(`/v1/debts/${debt.id}/payments/${paid.body.payments[0].id}`))
      .expect(200);
    expect(undone.body).toMatchObject({ paid: 0, status: 'OPEN' });
    expect(await f.balance(cash)).toBe(1_000_000);
  });
});

describe('debt status and editing', () => {
  it('flags a debt overdue once its due day has passed, until it is settled', async () => {
    const { f, friend } = await setup();
    const late = await f.debt(friend, { dueAt: dayKey(-2) });
    const today = await f.debt(friend, { dueAt: dayKey(0) });
    const soon = await f.debt(friend, { dueAt: dayKey(3) });
    const dated = await f.debt(friend, { dueAt: new Date(Date.now() - 3_600_000).toISOString() });

    const byId = async (id: string): Promise<{ status: string }> =>
      (await f.auth(http.get(`/v1/debts/${id}`)).expect(200)).body as { status: string };
    expect(await byId(late.id)).toMatchObject({ status: 'OVERDUE', daysUntilDue: -2 });
    expect(await byId(today.id)).toMatchObject({ status: 'OPEN', daysUntilDue: 0 });
    expect(await byId(soon.id)).toMatchObject({ status: 'OPEN', daysUntilDue: 3 });
    expect((await byId(dated.id)).status).toBe('OVERDUE');

    const overdue = await f.auth(http.get('/v1/debts?status=OVERDUE')).expect(200);
    expect(overdue.body.items).toHaveLength(2);
    expect(overdue.body.summary.overdueCount).toBe(2);

    await f
      .auth(http.post(`/v1/debts/${late.id}/payments`))
      .send({})
      .expect(201);
    expect((await byId(late.id)).status).toBe('SETTLED');
  });

  it('filters by direction, person and group, and totals the groups', async () => {
    const { f, friend } = await setup();
    const other = await f.person('منى');
    await f.debt(friend, { amount: 100_000, groupName: 'رحلة الساحل' });
    await f.debt(other, { direction: 'BORROWED', amount: 30_000, groupName: 'رحلة الساحل' });
    await f.debt(other, { amount: 7_000 });

    const lent = await f.auth(http.get('/v1/debts?direction=LENT')).expect(200);
    expect(lent.body.items).toHaveLength(2);
    const ofOther = await f.auth(http.get(`/v1/debts?personId=${other}`)).expect(200);
    expect(ofOther.body.items).toHaveLength(2);
    const trip = await f
      .auth(http.get(`/v1/debts?group=${encodeURIComponent('رحلة الساحل')}`))
      .expect(200);
    expect(trip.body.items).toHaveLength(2);
    expect(trip.body.summary).toMatchObject({ lent: 107_000, borrowed: 30_000, net: 77_000 });

    const groups = await f.auth(http.get('/v1/debts/groups')).expect(200);
    expect(groups.body.groups).toEqual([
      { name: 'رحلة الساحل', lent: 100_000, borrowed: 30_000, count: 2 },
    ]);
  });

  it('edits a debt, keeps its transaction in step and never drops below what was paid', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 100_000, accountId: cash });
    await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 40_000 })
      .expect(201);

    const below = await f
      .auth(http.patch(`/v1/debts/${debt.id}`))
      .send({ amount: 30_000 })
      .expect(400);
    expect(below.body.error.details).toMatchObject({ field: 'amount', reason: 'BELOW_PAID' });

    const edited = await f
      .auth(http.patch(`/v1/debts/${debt.id}`))
      .send({
        amount: 150_000,
        title: 'سلفة كبيرة',
        note: 'للعربية',
        dueAt: dayKey(5),
        groupName: 'عربية',
        includeInNetWorth: false,
      })
      .expect(200);
    expect(edited.body).toMatchObject({
      amount: 150_000,
      remaining: 110_000,
      title: 'سلفة كبيرة',
      groupName: 'عربية',
      includeInNetWorth: false,
      daysUntilDue: 5,
    });
    expect(await f.balance(cash)).toBe(850_000);

    const cleared = await f
      .auth(http.patch(`/v1/debts/${debt.id}`))
      .send({ dueAt: null, groupName: null })
      .expect(200);
    expect(cleared.body).toMatchObject({ dueAt: null, daysUntilDue: null, groupName: null });
  });

  it('leaves debts excluded from net worth out of the summary but keeps them listed', async () => {
    const { f, friend } = await setup();
    await f.debt(friend, { amount: 100_000 });
    await f.debt(friend, { amount: 50_000, includeInNetWorth: false });
    const list = await f.auth(http.get('/v1/debts')).expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.summary.lent).toBe(100_000);
  });
});

describe('deleting and settling', () => {
  it('refuses to delete a debt with repayments that moved money, then deletes it once they are undone', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 200_000, accountId: cash });
    const paid = await f
      .auth(http.post(`/v1/debts/${debt.id}/payments`))
      .send({ amount: 50_000, accountId: cash })
      .expect(201);
    expect(await f.balance(cash)).toBe(850_000);

    const refused = await f.auth(http.delete(`/v1/debts/${debt.id}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_PAYMENTS');
    expect(await f.balance(cash)).toBe(850_000);

    await f
      .auth(http.delete(`/v1/debts/${debt.id}/payments/${paid.body.payments[0].id}`))
      .expect(200);
    await f.auth(http.delete(`/v1/debts/${debt.id}`)).expect(204);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect((await f.auth(http.get('/v1/transactions')).expect(200)).body.total).toBe(0);
    await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(404);
  });

  it('settles every open debt in one direction for a person, oldest first', async () => {
    const { f, cash, friend } = await setup();
    const first = await f.debt(friend, { amount: 100_000, occurredAt: daysAgo(5) });
    const second = await f.debt(friend, { amount: 50_000, occurredAt: daysAgo(2) });
    await f.debt(friend, { direction: 'BORROWED', amount: 20_000 });
    await f
      .auth(http.post(`/v1/debts/${first.id}/payments`))
      .send({ amount: 30_000 })
      .expect(201);

    const result = await f
      .auth(http.post(`/v1/people/${friend}/settle`))
      .send({ direction: 'LENT', accountId: cash })
      .expect(200);
    expect(result.body).toEqual({ count: 2, totals: [{ currency: 'EGP', total: 120_000 }] });
    expect(await f.balance(cash)).toBe(1_120_000);
    for (const id of [first.id, second.id]) {
      const settled = await f.auth(http.get(`/v1/debts/${id}`)).expect(200);
      expect(settled.body.status).toBe('SETTLED');
    }
    const person = await f.auth(http.get(`/v1/people/${friend}`)).expect(200);
    expect(person.body.balance).toMatchObject({ lent: 0, borrowed: 20_000 });

    const again = await f
      .auth(http.post(`/v1/people/${friend}/settle`))
      .send({ direction: 'LENT' })
      .expect(200);
    expect(again.body.count).toBe(0);
  });

  it('settles only the selected debts and rejects mixed or foreign selections', async () => {
    const { f, friend } = await setup();
    const a = await f.debt(friend, { amount: 10_000 });
    const b = await f.debt(friend, { amount: 20_000 });
    const c = await f.debt(friend, { amount: 30_000 });
    const borrowed = await f.debt(friend, { direction: 'BORROWED', amount: 5_000 });

    const done = await f
      .auth(http.post('/v1/debts/settle'))
      .send({ ids: [a.id, b.id] })
      .expect(200);
    expect(done.body.count).toBe(2);
    expect((await f.auth(http.get(`/v1/debts/${c.id}`)).expect(200)).body.status).toBe('OPEN');

    const mixed = await f
      .auth(http.post('/v1/debts/settle'))
      .send({ ids: [c.id, borrowed.id] })
      .expect(400);
    expect(mixed.body.error.details.reason).toBe('MIXED_DIRECTION');

    const stranger = finance(http, (await signIn('01066666666')).bearer);
    await stranger
      .auth(http.post('/v1/debts/settle'))
      .send({ ids: [c.id] })
      .expect(404);
    await stranger.auth(http.get(`/v1/debts/${c.id}`)).expect(404);
    expect((await f.auth(http.get(`/v1/debts/${c.id}`)).expect(200)).body.status).toBe('OPEN');
  });

  it('settling with an account in the wrong currency changes nothing', async () => {
    const { f, friend } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const a = await f.debt(friend, { amount: 10_000 });
    const failed = await f
      .auth(http.post('/v1/debts/settle'))
      .send({ ids: [a.id], accountId: usd })
      .expect(400);
    expect(failed.body.error.details.reason).toBe('CURRENCY_MISMATCH');
    expect((await f.auth(http.get(`/v1/debts/${a.id}`)).expect(200)).body.paid).toBe(0);
  });
});

describe('debt summary', () => {
  it('warns when borrowed money is more than half of the positive balances', async () => {
    const { bearer } = await signIn('01077777777');
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 100_000 });
    const friend = await f.person();

    await f.debt(friend, { direction: 'BORROWED', amount: 50_000 });
    expect((await f.auth(http.get('/v1/debts')).expect(200)).body.summary.highDebt).toBe(false);

    const more = await f.debt(friend, { direction: 'BORROWED', amount: 1 });
    const list = await f.auth(http.get('/v1/debts')).expect(200);
    expect(list.body.summary).toMatchObject({ borrowed: 50_001, highDebt: true });

    await f
      .auth(http.post(`/v1/debts/${more.id}/payments`))
      .send({})
      .expect(201);
    expect((await f.auth(http.get('/v1/debts')).expect(200)).body.summary.highDebt).toBe(false);
    expect(await f.balance(cash)).toBe(100_000);
  });
});

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

describe('correcting a payment', () => {
  type Finance = ReturnType<typeof finance>;

  const pay = (f: Finance, debtId: string, body: Record<string, unknown>) =>
    f.auth(http.post(`/v1/debts/${debtId}/payments`)).send(body);
  const at = (f: Finance, debtId: string, paymentId: string) =>
    f.auth(http.patch(`/v1/debts/${debtId}/payments/${paymentId}`));

  async function paid(f: Finance, debtId: string, body: Record<string, unknown>) {
    const response = await pay(f, debtId, body).expect(201);
    return (response.body.payments as { id: string; transactionId: string | null }[]).at(-1) as {
      id: string;
      transactionId: string | null;
    };
  }

  it('moves the changed amount, date and note through the same transaction', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 100_000, accountId: cash });
    const payment = await paid(f, debt.id, { amount: 40_000, accountId: cash });
    expect(await f.balance(cash)).toBe(940_000);

    const occurredAt = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const settled = await at(f, debt.id, payment.id)
      .send({ amount: 100_000, occurredAt, note: 'كله' })
      .expect(200);
    expect(settled.body).toMatchObject({ paid: 100_000, remaining: 0, status: 'SETTLED' });
    expect(settled.body.payments).toHaveLength(1);
    expect(settled.body.payments[0]).toMatchObject({
      id: payment.id,
      transactionId: payment.transactionId,
      amount: 100_000,
      occurredAt,
      note: 'كله',
    });
    expect(await f.balance(cash)).toBe(1_000_000);
    const movement = await f
      .auth(http.get(`/v1/transactions/${payment.transactionId}`))
      .expect(200);
    expect(movement.body).toMatchObject({
      type: 'DEBT_IN',
      amount: 100_000,
      occurredAt,
      note: 'كله',
      managedBy: 'DEBT',
    });

    const partial = await at(f, debt.id, payment.id).send({ amount: 1 }).expect(200);
    expect(partial.body).toMatchObject({ remaining: 99_999, status: 'PARTIAL' });
    expect(await f.balance(cash)).toBe(900_001);
  });

  it('moves a payment between accounts, off them and back', async () => {
    const { f, cash, friend } = await setup();
    const bank = await f.account({ name: 'بنك', openingBalance: 200_000 });
    const debt = await f.debt(friend, { direction: 'BORROWED', amount: 100_000 });
    const payment = await paid(f, debt.id, { amount: 30_000, accountId: cash });
    expect(await f.balance(cash)).toBe(970_000);

    await at(f, debt.id, payment.id).send({ accountId: bank }).expect(200);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect(await f.balance(bank)).toBe(170_000);

    const off = await at(f, debt.id, payment.id).send({ accountId: null }).expect(200);
    expect(off.body.payments[0]).toMatchObject({ account: null, transactionId: null });
    expect(off.body.paid).toBe(30_000);
    expect(await f.balance(bank)).toBe(200_000);
    await f.auth(http.get(`/v1/transactions/${payment.transactionId}`)).expect(404);

    const back = await at(f, debt.id, payment.id)
      .send({ accountId: cash, amount: 50_000 })
      .expect(200);
    const id = back.body.payments[0].transactionId as string;
    const movement = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(movement.body).toMatchObject({ type: 'DEBT_OUT', amount: 50_000 });
    expect(await f.balance(cash)).toBe(950_000);
    await f.auth(http.delete(`/v1/debts/${debt.id}/payments/${payment.id}`)).expect(200);
    expect(await f.balance(cash)).toBe(1_000_000);
  });

  it('never pays more than the debt, also when two corrections arrive together', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 100_000 });
    const a = await paid(f, debt.id, { amount: 30_000, accountId: cash });
    const b = await paid(f, debt.id, { amount: 20_000, accountId: cash });
    const over = await at(f, debt.id, a.id).send({ amount: 80_001 }).expect(400);
    expect(over.body.error.details).toMatchObject({ reason: 'ABOVE_REMAINING', max: 80_000 });
    expect(await f.balance(cash)).toBe(1_050_000);

    const results = await Promise.all([
      at(f, debt.id, a.id).send({ amount: 80_000 }),
      at(f, debt.id, b.id).send({ amount: 70_000 }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 400]);
    const detail = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    expect(detail.body.remaining).toBe(0);
    expect(await f.balance(cash)).toBe(1_100_000);
  });

  it('changes a payment made by settling, and keeps the own share of a split as spending', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 50_000 });
    await f
      .auth(http.post('/v1/debts/settle'))
      .send({ ids: [debt.id], accountId: cash })
      .expect(200);
    const settled = await f.auth(http.get(`/v1/debts/${debt.id}`)).expect(200);
    const reduced = await at(f, debt.id, settled.body.payments[0].id as string)
      .send({ amount: 20_000 })
      .expect(200);
    expect(reduced.body).toMatchObject({ status: 'PARTIAL', remaining: 30_000 });
    expect(await f.balance(cash)).toBe(1_020_000);

    const food = await f.categoryId('food');
    const split = await f
      .auth(http.post('/v1/splits'))
      .send({
        title: 'عشاء',
        method: 'EQUAL',
        subtotal: 60_000,
        categoryId: food,
        paidByMe: false,
        paidByPersonId: friend,
        participants: [
          { key: 'me', name: 'أنا', isMe: true },
          { key: 'a', name: 'منى' },
        ],
      })
      .expect(201);
    const shareDebt = split.body.participants[0].debtId as string;
    const share = await paid(f, shareDebt, {});
    const linked = await at(f, shareDebt, share.id)
      .send({ accountId: cash, amount: 25_000 })
      .expect(200);
    const id = linked.body.payments[0].transactionId as string;
    const expense = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(expense.body).toMatchObject({
      type: 'EXPENSE',
      amount: 25_000,
      category: { id: food },
      managedBy: 'DEBT',
    });
    expect(await f.balance(cash)).toBe(995_000);

    await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ amount: 10_000 })
      .expect(201);
    const below = await at(f, shareDebt, share.id).send({ amount: 9_999 }).expect(400);
    expect(below.body.error.details.reason).toBe('BELOW_REFUNDED');
    await at(f, shareDebt, share.id).send({ accountId: null }).expect(400);
    expect(await f.balance(cash)).toBe(1_005_000);
  });

  it('refuses unusable accounts, future dates, empty bodies and other people', async () => {
    const { f, cash, friend } = await setup();
    const dollars = await f.account({ name: 'دولار', currency: 'USD' });
    const debt = await f.debt(friend, { amount: 50_000 });
    const second = await f.debt(friend, { amount: 50_000 });
    const payment = await paid(f, debt.id, { amount: 10_000, accountId: cash });
    await at(f, debt.id, payment.id).send({}).expect(400);
    await at(f, debt.id, payment.id).send({ amount: 0 }).expect(400);
    await at(f, debt.id, payment.id).send({ accountId: dollars }).expect(400);
    await at(f, debt.id, payment.id)
      .send({ occurredAt: new Date(Date.now() + 3 * 86_400_000).toISOString() })
      .expect(400);
    await at(f, second.id, payment.id).send({ amount: 5 }).expect(404);
    const stranger = finance(http, (await signIn('01033334444')).bearer);
    const foreign = await stranger.account();
    await at(stranger, debt.id, payment.id).send({ amount: 5 }).expect(404);
    await at(f, debt.id, payment.id).send({ accountId: foreign }).expect(404);
    expect(await f.balance(cash)).toBe(1_010_000);
  });

  it('deletes a payment once when asked twice at the same moment', async () => {
    const { f, cash, friend } = await setup();
    const debt = await f.debt(friend, { amount: 50_000 });
    const payment = await paid(f, debt.id, { amount: 10_000, accountId: cash });
    const undo = () => f.auth(http.delete(`/v1/debts/${debt.id}/payments/${payment.id}`));
    const results = await Promise.all([undo(), undo()]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 404]);
    expect(await f.balance(cash)).toBe(1_000_000);
  });
});
