import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  addLocalMonths,
  dateKey,
  localDate,
  startOfToday,
} from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, signIn } = useTestApp();

type Finance = ReturnType<typeof finance>;

const inDays = (days: number) => dateKey(addLocalDays(startOfToday(), days));

async function setup() {
  const { bearer } = await signIn();
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  return { f, cash };
}

const create = (f: Finance, body: Record<string, unknown>) =>
  f.auth(http.post('/v1/recurring')).send({
    kind: 'BILL',
    name: 'كهرباء',
    amount: 50_000,
    frequency: 'MONTHLY',
    nextDueDate: inDays(10),
    ...body,
  });

const act = (f: Finance, id: string, action: string, body: Record<string, unknown> = {}) =>
  f.auth(http.post(`/v1/recurring/${id}/${action}`)).send(body);

async function made(f: Finance, body: Record<string, unknown>) {
  return (await create(f, body).expect(201)).body as { id: string; nextDueDate: string };
}

describe('creating', () => {
  it('tracks a bill, a subscription and an installment plan', async () => {
    const { f, cash } = await setup();
    const bill = await create(f, { accountId: cash }).expect(201);
    expect(bill.body).toMatchObject({
      kind: 'BILL',
      currency: 'EGP',
      status: 'UPCOMING',
      daysUntilDue: 10,
      remindDaysBefore: 2,
      installment: null,
      account: { id: cash },
    });

    await create(f, { kind: 'SUBSCRIPTION', name: 'Netflix', amount: 19_900 }).expect(201);
    const plan = await create(f, {
      kind: 'INSTALLMENT',
      name: 'تلاجة',
      totalInstallments: 12,
    }).expect(201);
    expect(plan.body.installment).toEqual({
      paidCount: 0,
      remainingCount: 12,
      remainingAmount: 600_000,
      progressPercent: 0,
    });

    const subscriptions = await f.auth(http.get('/v1/recurring?kind=SUBSCRIPTION')).expect(200);
    expect(subscriptions.body.items.map((item: { name: string }) => item.name)).toEqual([
      'Netflix',
    ]);
  });

  it('checks installments, accounts, categories and currencies', async () => {
    const { f } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const reason = async (body: Record<string, unknown>): Promise<string> =>
      (await create(f, body).expect(400)).body.error.details.reason as string;

    expect(await reason({ kind: 'INSTALLMENT' })).toBe('REQUIRED');
    expect(await reason({ totalInstallments: 3 })).toBe('NOT_ALLOWED');
    expect(await reason({ categoryId: await f.categoryId('salary') })).toBe('KIND_MISMATCH');
    expect(await reason({ accountId: usd, currency: 'EGP' })).toBe('CURRENCY_MISMATCH');
    await create(f, { nextDueDate: '14/12/2026' }).expect(400);

    const dollars = await create(f, { accountId: usd }).expect(201);
    expect(dollars.body.currency).toBe('USD');

    const stranger = finance(http, (await signIn('01022222222')).bearer);
    await create(f, { accountId: await stranger.account() }).expect(404);
  });
});

describe('paying', () => {
  it('records an expense, lowers the balance and keeps the 31st after a short month', async () => {
    const { f, cash } = await setup();
    const bill = await made(f, { accountId: cash, nextDueDate: '2027-01-31' });

    const paid = await act(f, bill.id, 'pay').expect(201);
    expect(paid.body.recurring.nextDueDate).toBe('2027-02-28');
    expect(paid.body.occurrence).toMatchObject({
      status: 'PAID',
      dueDate: '2027-01-31',
      amount: 50_000,
    });
    expect(paid.body.transaction).toMatchObject({
      type: 'EXPENSE',
      amount: 50_000,
      title: 'كهرباء',
      note: 'كهرباء',
      category: { key: 'other_expense' },
    });
    expect(await f.balance(cash)).toBe(950_000);

    const next = await act(f, bill.id, 'pay', { amount: 45_000 }).expect(201);
    expect(next.body.recurring.nextDueDate).toBe('2027-03-31');
    expect(await f.balance(cash)).toBe(905_000);
  });

  it('uses its own category and lets the request pick the account', async () => {
    const { f } = await setup();
    const wallet = await f.account({ kind: 'WALLET', openingBalance: 500_000 });
    const sub = await made(f, {
      kind: 'SUBSCRIPTION',
      name: 'Spotify',
      categoryId: await f.categoryId('subscriptions'),
    });

    await act(f, sub.id, 'pay').expect(400);
    const paid = await act(f, sub.id, 'pay', { accountId: wallet }).expect(201);
    expect(paid.body.transaction.category.key).toBe('subscriptions');
    expect(paid.body.transaction.account.id).toBe(wallet);
    expect(await f.balance(wallet)).toBe(450_000);
  });

  it('refuses a payment account in another currency', async () => {
    const { f } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const bill = await made(f, {});
    const refused = await act(f, bill.id, 'pay', { accountId: usd }).expect(400);
    expect(refused.body.error.details.reason).toBe('CURRENCY_MISMATCH');
  });
});

describe('settling without a payment', () => {
  it('moves on when paid outside or skipped, with no transaction', async () => {
    const { f, cash } = await setup();
    const bill = await made(f, { accountId: cash, nextDueDate: '2027-01-15' });

    const outside = await act(f, bill.id, 'paid-outside').expect(201);
    expect(outside.body).toMatchObject({
      recurring: { nextDueDate: '2027-02-15' },
      occurrence: { status: 'PAID_OUTSIDE' },
      transaction: null,
    });
    const skipped = await act(f, bill.id, 'skip').expect(201);
    expect(skipped.body.recurring.nextDueDate).toBe('2027-03-15');

    expect(await f.balance(cash)).toBe(1_000_000);
    const all = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(all.body.total).toBe(0);

    const detail = await f.auth(http.get(`/v1/recurring/${bill.id}`)).expect(200);
    expect(detail.body.occurrences.map((o: { status: string }) => o.status)).toEqual([
      'SKIPPED',
      'PAID_OUTSIDE',
    ]);
    expect(detail.body.recurring.lastOccurrence.status).toBe('SKIPPED');
  });
});

describe('undo', () => {
  it('restores the due date and deletes the transaction', async () => {
    const { f, cash } = await setup();
    const bill = await made(f, { accountId: cash, nextDueDate: '2027-01-31' });
    const paid = await act(f, bill.id, 'pay').expect(201);

    const undone = await act(f, bill.id, 'undo').expect(200);
    expect(undone.body.recurring).toMatchObject({
      nextDueDate: '2027-01-31',
      lastOccurrence: null,
    });
    expect(await f.balance(cash)).toBe(1_000_000);
    await f.auth(http.get(`/v1/transactions/${paid.body.transaction.id}`)).expect(404);

    await act(f, bill.id, 'undo').expect(409);
    await act(f, bill.id, 'pay').expect(201);
  });

  it('only takes back the latest outcome', async () => {
    const { f } = await setup();
    const bill = await made(f, { nextDueDate: '2027-01-10' });
    await act(f, bill.id, 'skip').expect(201);
    await act(f, bill.id, 'paid-outside').expect(201);
    const undone = await act(f, bill.id, 'undo').expect(200);
    expect(undone.body.recurring.nextDueDate).toBe('2027-02-10');
    expect(undone.body.recurring.lastOccurrence.status).toBe('SKIPPED');
  });
});

describe('installments', () => {
  it('finish after the last payment and refuse further actions', async () => {
    const { f, cash } = await setup();
    const plan = await made(f, {
      kind: 'INSTALLMENT',
      accountId: cash,
      totalInstallments: 2,
      nextDueDate: '2027-01-10',
    });

    await act(f, plan.id, 'skip').expect(201);
    const first = await act(f, plan.id, 'pay').expect(201);
    expect(first.body.recurring.installment).toEqual({
      paidCount: 1,
      remainingCount: 1,
      remainingAmount: 50_000,
      progressPercent: 50,
    });
    expect(first.body.recurring.finished).toBe(false);

    const last = await act(f, plan.id, 'paid-outside').expect(201);
    expect(last.body.recurring).toMatchObject({ finished: true, status: 'FINISHED' });
    expect(last.body.recurring.installment.progressPercent).toBe(100);

    await act(f, plan.id, 'pay').expect(409);
    await act(f, plan.id, 'skip').expect(409);
    await act(f, plan.id, 'paid-outside').expect(409);

    const reopened = await act(f, plan.id, 'undo').expect(200);
    expect(reopened.body.recurring.finished).toBe(false);
  });

  it('cannot be set below what is already paid', async () => {
    const { f, cash } = await setup();
    const plan = await made(f, { kind: 'INSTALLMENT', accountId: cash, totalInstallments: 5 });
    await act(f, plan.id, 'pay').expect(201);
    await act(f, plan.id, 'pay').expect(201);
    const refused = await f
      .auth(http.patch(`/v1/recurring/${plan.id}`))
      .send({ totalInstallments: 1 })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('BELOW_PAID');
  });
});

describe('status and totals', () => {
  it('flags overdue and due-soon payments and totals the month', async () => {
    const { f } = await setup();
    await made(f, { name: 'متأخر', nextDueDate: inDays(-3) });
    await made(f, { name: 'قريب', nextDueDate: inDays(1), frequency: 'WEEKLY', amount: 12_000 });
    await made(f, {
      name: 'بعيد',
      nextDueDate: inDays(20),
      frequency: 'QUARTERLY',
      amount: 30_000,
    });
    await made(f, {
      name: 'سنوي',
      nextDueDate: inDays(200),
      frequency: 'YEARLY',
      amount: 1_200_000,
    });
    await made(f, { name: 'دولار', currency: 'USD', amount: 999_999 });

    const { body } = await f.auth(http.get('/v1/recurring')).expect(200);
    const byName = Object.fromEntries(
      body.items.map((item: { name: string }) => [item.name, item]),
    );
    expect(byName['متأخر']).toMatchObject({ status: 'OVERDUE', daysUntilDue: -3 });
    expect(byName['قريب']).toMatchObject({ status: 'DUE_SOON', monthlyEquivalent: 52_000 });
    expect(byName['بعيد']).toMatchObject({ status: 'UPCOMING', monthlyEquivalent: 10_000 });
    expect(byName['سنوي'].monthlyEquivalent).toBe(100_000);
    expect(body.items[0].name).toBe('متأخر');
    expect(body.summary).toEqual({
      paidThisMonth: 0,
      paidCount: 0,
      monthlyTotal: 50_000 + 52_000 + 10_000 + 100_000,
      overdueCount: 1,
      dueThisWeek: 1,
    });
  });
});

describe('paid this month', () => {
  it('adds up the occurrences due this month that were paid here or outside', async () => {
    const { f, cash } = await setup();
    const rent = await made(f, { name: 'إيجار', accountId: cash, nextDueDate: inDays(0) });
    const net = await made(f, { name: 'نت', amount: 30_000, nextDueDate: inDays(0) });
    await made(f, { name: 'غاز', nextDueDate: inDays(0) });
    const old = await made(f, { name: 'قديم', accountId: cash, nextDueDate: inDays(-40) });

    await act(f, rent.id, 'pay').expect(201);
    await act(f, net.id, 'paid-outside').expect(201);
    await act(f, old.id, 'pay').expect(201);

    const { body } = await f.auth(http.get('/v1/recurring')).expect(200);
    expect(body.summary).toMatchObject({ paidThisMonth: 80_000, paidCount: 2 });
  });

  it('follows the kind filter and ignores archived and foreign-currency payments', async () => {
    const { f, cash } = await setup();
    const usd = await f.account({ name: 'دولار', currency: 'USD' });
    const bill = await made(f, { accountId: cash, nextDueDate: inDays(0) });
    const sub = await made(f, {
      kind: 'SUBSCRIPTION',
      name: 'نتفلكس',
      amount: 20_000,
      accountId: cash,
      nextDueDate: inDays(0),
    });
    const dollars = await made(f, {
      name: 'دولار',
      currency: 'USD',
      accountId: usd,
      nextDueDate: inDays(0),
    });
    await act(f, bill.id, 'pay').expect(201);
    await act(f, sub.id, 'pay').expect(201);
    await act(f, dollars.id, 'pay').expect(201);

    const all = await f.auth(http.get('/v1/recurring')).expect(200);
    expect(all.body.summary).toMatchObject({ paidThisMonth: 70_000, paidCount: 2 });
    const subs = await f.auth(http.get('/v1/recurring?kind=SUBSCRIPTION')).expect(200);
    expect(subs.body.summary).toMatchObject({ paidThisMonth: 20_000, paidCount: 1 });

    await f
      .auth(http.patch(`/v1/recurring/${sub.id}`))
      .send({ archived: true })
      .expect(200);
    const after = await f.auth(http.get('/v1/recurring')).expect(200);
    expect(after.body.summary).toMatchObject({ paidThisMonth: 50_000, paidCount: 1 });
  });
});

describe('managing', () => {
  it('edits, archives and deletes while keeping the transactions', async () => {
    const { f, cash } = await setup();
    const bill = await made(f, { accountId: cash });
    const paid = await act(f, bill.id, 'pay').expect(201);

    const edited = await f
      .auth(http.patch(`/v1/recurring/${bill.id}`))
      .send({
        name: 'نت',
        amount: 40_000,
        frequency: 'YEARLY',
        nextDueDate: '2027-05-31',
        note: 'سنة',
      })
      .expect(200);
    expect(edited.body).toMatchObject({
      name: 'نت',
      amount: 40_000,
      nextDueDate: '2027-05-31',
      note: 'سنة',
    });
    const moved = await act(f, bill.id, 'skip').expect(201);
    expect(moved.body.recurring.nextDueDate).toBe('2028-05-31');

    await f
      .auth(http.patch(`/v1/recurring/${bill.id}`))
      .send({ archived: true })
      .expect(200);
    expect((await f.auth(http.get('/v1/recurring')).expect(200)).body.items).toEqual([]);
    await act(f, bill.id, 'pay').expect(409);

    await f.auth(http.delete(`/v1/recurring/${bill.id}`)).expect(204);
    await f.auth(http.get(`/v1/recurring/${bill.id}`)).expect(404);
    await f.auth(http.get(`/v1/transactions/${paid.body.transaction.id}`)).expect(200);
  });

  it('keeps the payment when its account is deleted', async () => {
    const { f, cash } = await setup();
    const bill = await made(f, { accountId: cash });
    await f.auth(http.delete(`/v1/accounts/${cash}`)).expect(204);
    const detail = await f.auth(http.get(`/v1/recurring/${bill.id}`)).expect(200);
    expect(detail.body.recurring.account).toBeNull();
  });

  it('keeps payments private to their owner', async () => {
    const { f } = await setup();
    const bill = await made(f, {});
    const other = finance(http, (await signIn('01022222222')).bearer);
    await other.auth(http.get(`/v1/recurring/${bill.id}`)).expect(404);
    await act(other, bill.id, 'skip').expect(404);
    await other.auth(http.delete(`/v1/recurring/${bill.id}`)).expect(404);
    expect((await other.auth(http.get('/v1/recurring')).expect(200)).body.items).toEqual([]);
  });
});

describe('calendar', () => {
  it('projects due dates forward inside the window', async () => {
    const { f } = await setup();
    await made(f, { name: 'إيجار', nextDueDate: '2027-01-15' });
    await made(f, { name: 'جيم', nextDueDate: '2027-01-02', frequency: 'WEEKLY', amount: 8_000 });
    await made(f, {
      kind: 'INSTALLMENT',
      name: 'قسط',
      nextDueDate: '2027-01-10',
      totalInstallments: 2,
    });

    const { body } = await f
      .auth(http.get('/v1/recurring/calendar?from=2027-01-01&to=2027-03-31'))
      .expect(200);
    const dates = (name: string): string[] =>
      (body.items as { date: string; recurring: { name: string } }[])
        .filter((i: { recurring: { name: string } }) => i.recurring.name === name)
        .map((i: { date: string }) => i.date);

    expect(dates('إيجار')).toEqual(['2027-01-15', '2027-02-15', '2027-03-15']);
    expect(dates('جيم')).toHaveLength(13);
    expect(dates('قسط')).toEqual(['2027-01-10', '2027-02-10']);
    expect(body.items[0]).toMatchObject({ date: '2027-01-02', amount: 8_000, currency: 'EGP' });

    const january = await f
      .auth(http.get('/v1/recurring/calendar?from=2027-01-12&to=2027-01-20'))
      .expect(200);
    expect(january.body.items.map((i: { date: string }) => i.date)).toEqual([
      '2027-01-15',
      '2027-01-16',
    ]);
  });

  it('limits the window to 92 days', async () => {
    const { f } = await setup();
    await f.auth(http.get('/v1/recurring/calendar?from=2027-01-01&to=2027-04-03')).expect(200);
    const refused = await f
      .auth(http.get('/v1/recurring/calendar?from=2027-01-01&to=2027-04-04'))
      .expect(400);
    expect(refused.body.error.details.reason).toBe('WINDOW_TOO_LARGE');
    await f.auth(http.get('/v1/recurring/calendar?from=2027-02-01&to=2027-01-01')).expect(400);
  });
});

describe('suggestions', () => {
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

  it('spots a monthly subscription and stops suggesting it once tracked', async () => {
    const { f, cash } = await setup();
    const fun = 'fun';
    await f.expense(cash, 19_900, fun, { title: ' netflix', occurredAt: ago(62) });
    await f.expense(cash, 20_000, fun, { title: 'NETFLIX', occurredAt: ago(31) });
    await f.expense(cash, 19_900, fun, { title: 'Netflix', occurredAt: ago(1) });
    await f.expense(cash, 5_000, 'food', { title: 'غدا', occurredAt: ago(10) });
    await f.expense(cash, 5_000, 'food', { title: 'غدا', occurredAt: ago(7) });
    await f.expense(cash, 18_000, fun, { title: 'Disney', occurredAt: ago(60) });
    await f.expense(cash, 90_000, fun, { title: 'Disney', occurredAt: ago(30) });

    const { body } = await f.auth(http.get('/v1/recurring/suggestions')).expect(200);
    expect(body.items).toHaveLength(1);
    const last = new Date(ago(1));
    expect(body.items[0]).toMatchObject({
      name: 'Netflix',
      amount: 19_900,
      currency: 'EGP',
      frequency: 'MONTHLY',
      accountId: cash,
      occurrences: 3,
      nextDueDate: dateKey(addLocalMonths(startOfToday(last), 1, localDate(last).day)),
    });

    await made(f, { kind: 'SUBSCRIPTION', name: 'netflix ' });
    expect((await f.auth(http.get('/v1/recurring/suggestions')).expect(200)).body.items).toEqual(
      [],
    );
  });

  it('spots weekly payments and ignores other currencies mixed in', async () => {
    const { f, cash } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    await f.expense(cash, 30_000, 'health', { title: 'Gym', occurredAt: ago(15) });
    await f.expense(cash, 30_000, 'health', { title: 'Gym', occurredAt: ago(8) });
    await f.expense(cash, 30_000, 'health', { title: 'Gym', occurredAt: ago(1) });
    await f.expense(usd, 900, 'health', { title: 'Gym', occurredAt: ago(40) });

    const { body } = await f.auth(http.get('/v1/recurring/suggestions')).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ name: 'Gym', frequency: 'WEEKLY', occurrences: 3 });
  });
});
