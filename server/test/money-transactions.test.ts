import { describe, expect, it, onTestFinished } from 'vitest';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

async function setup(phone?: string) {
  const { bearer } = await signIn(phone);
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 10_000_000 });
  return { f, cash, bearer };
}

const refund = (f: ReturnType<typeof finance>, id: string, body: Record<string, unknown> = {}) =>
  f.auth(http.post(`/v1/transactions/${id}/refund`)).send(body);

describe('refund of an expense excluded from stats (M-02)', () => {
  it('is excluded too, so spending is not driven below what was counted', async () => {
    const { f, cash } = await setup();
    await f.expense(cash, 600_000, 'food');
    const laptop = await f.expense(cash, 2_000_000, 'shopping', { excludeFromStats: true });
    const refunded = await refund(f, laptop.id).expect(201);
    expect(refunded.body.excludeFromStats).toBe(true);

    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.spending.total).toBe(600_000);
    const list = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(list.body.totals.spending).toBe(600_000);
  });

  it('follows the flag when it is switched on after the refund exists', async () => {
    const { f, cash } = await setup();
    await f.expense(cash, 600_000, 'food');
    const laptop = await f.expense(cash, 2_000_000, 'shopping');
    await refund(f, laptop.id).expect(201);
    await f
      .auth(http.patch(`/v1/transactions/${laptop.id}`))
      .send({ excludeFromStats: true })
      .expect(200);

    const dashboard = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(dashboard.body.spending.total).toBe(600_000);

    await f
      .auth(http.patch(`/v1/transactions/${laptop.id}`))
      .send({ excludeFromStats: false })
      .expect(200);
    const again = await f.auth(http.get('/v1/dashboard')).expect(200);
    expect(again.body.spending.total).toBe(600_000);
  });
});

describe('concurrent refunds (M-04)', () => {
  it('lets only one of several simultaneous full refunds through', async () => {
    const { f, cash } = await setup();
    const spent = await f.expense(cash, 100_000, 'food');
    const results = await Promise.all(
      Array.from({ length: 6 }, () => refund(f, spent.id).then((r) => r.status)),
    );
    expect(results.filter((status) => status === 201)).toHaveLength(1);
    expect(results.filter((status) => status === 409)).toHaveLength(5);
    expect(await f.balance(cash)).toBe(10_000_000);
    const original = await f.auth(http.get(`/v1/transactions/${spent.id}`)).expect(200);
    expect(original.body.refundedAmount).toBe(100_000);
  });
});

describe('searching for a huge number (M-10)', () => {
  it('answers instead of failing', async () => {
    const { f, cash } = await setup();
    await f.expense(cash, 1_000);
    const response = await f
      .auth(http.get('/v1/transactions').query({ q: '99999999999999999999' }))
      .expect(200);
    expect(response.body.total).toBe(0);
  });
});

describe('transfer fees under an account filter (M-14)', () => {
  it('counts the fee only on the account that paid it', async () => {
    const { f, cash: bank } = await setup();
    const wallet = await f.account({ name: 'محفظة', kind: 'WALLET' });
    await f
      .record({
        type: 'TRANSFER',
        accountId: bank,
        toAccountId: wallet,
        amount: 100_000,
        fee: 100,
      })
      .expect(201);

    const incoming = await f.auth(http.get('/v1/transactions').query({ accountId: wallet }));
    expect(incoming.body.total).toBe(1);
    expect(incoming.body.totals.spending).toBe(0);
    expect(incoming.body.days[0].spending).toBe(0);

    const outgoing = await f.auth(http.get('/v1/transactions').query({ accountId: bank }));
    expect(outgoing.body.totals.spending).toBe(100);
    expect(outgoing.body.days[0].spending).toBe(100);
  });
});

describe('transactions that belong to a recurring payment or a split (M-12)', () => {
  it('keeps the occurrence amount in step and refuses to delete a paid bill payment', async () => {
    const { f, cash } = await setup();
    const rent = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'BILL',
        name: 'الإيجار',
        amount: 500_000,
        frequency: 'MONTHLY',
        nextDueDate: dateKey(addLocalDays(startOfToday(), 3)),
        accountId: cash,
      })
      .expect(201);
    const paid = await f
      .auth(http.post(`/v1/recurring/${rent.body.id}/pay`))
      .send({})
      .expect(201);
    const transactionId = paid.body.transaction.id as string;

    await f
      .auth(http.patch(`/v1/transactions/${transactionId}`))
      .send({ amount: 550_000 })
      .expect(200);
    const detail = await f.auth(http.get(`/v1/recurring/${rent.body.id}`)).expect(200);
    expect(detail.body.occurrences[0].amount).toBe(550_000);

    const refused = await f.auth(http.delete(`/v1/transactions/${transactionId}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('MANAGED_BY_RECURRING');
    await f.auth(http.post(`/v1/recurring/${rent.body.id}/undo`)).expect(200);
    expect(await f.balance(cash)).toBe(10_000_000);
  });

  it('refuses to change the amount of, or delete, the expense a split created', async () => {
    const { f, cash } = await setup();
    const split = await f
      .auth(http.post('/v1/splits'))
      .send({
        title: 'عشاء',
        method: 'EQUAL',
        subtotal: 90_000,
        accountId: cash,
        participants: [
          { key: 'me', name: 'أنا', isMe: true },
          { key: 'a', name: 'منى' },
        ],
      })
      .expect(201);
    const id = split.body.transactionId as string;

    const edit = await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ amount: 1_000 })
      .expect(409);
    expect(edit.body.error.details.reason).toBe('MANAGED_BY_SPLIT');
    const del = await f.auth(http.delete(`/v1/transactions/${id}`)).expect(409);
    expect(del.body.error.details.reason).toBe('MANAGED_BY_SPLIT');
    await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ note: 'ملاحظة' })
      .expect(200);
  });
});

describe('history entitlement (M-15)', () => {
  it('keeps free history and applies an explicit limited-history fixture', async () => {
    const { f, cash } = await setup();
    const old = await f.expense(cash, 1_000, 'food', {
      occurredAt: addLocalDays(startOfToday(), -120).toISOString(),
    });
    const budget = await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'أكل',
        amount: 100_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);

    await f.auth(http.get(`/v1/transactions/${old.id}`)).expect(200);
    const free = await f.auth(http.get(`/v1/budgets/${budget.body.id}`)).expect(200);
    expect(free.body.history).toHaveLength(6);
    const plan = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
    const limits = plan.limits as Record<string, number | boolean | null>;
    expect(limits.fullHistory).toBe(true);
    await db.plan.update({
      where: { code: 'FREE' },
      data: { limits: { ...limits, fullHistory: false } },
    });
    onTestFinished(async () => {
      await db.plan.update({ where: { code: 'FREE' }, data: { limits } });
    });
    await f.auth(http.get(`/v1/transactions/${old.id}`)).expect(404);
    const limited = await f.auth(http.get(`/v1/budgets/${budget.body.id}`)).expect(200);
    const cutoff = Date.now() - 90 * 86_400_000;
    expect(limited.body.history.length).toBeLessThan(6);
    for (const period of limited.body.history as { end: string }[]) {
      expect(new Date(period.end).getTime()).toBeGreaterThan(cutoff);
    }

    await f.auth(http.post('/v1/subscription/trial')).expect(201);
    await f.auth(http.get(`/v1/transactions/${old.id}`)).expect(200);
    const full = await f.auth(http.get(`/v1/budgets/${budget.body.id}`)).expect(200);
    expect(full.body.history).toHaveLength(6);
  });
});
