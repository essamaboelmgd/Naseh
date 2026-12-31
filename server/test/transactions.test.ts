import { describe, expect, it, onTestFinished } from 'vitest';
import { dateKey, startOfToday } from '../src/lib/period.js';
import { DAY } from '../src/lib/time.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

async function setup() {
  const session = await signIn();
  const f = finance(http, session.bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  return { ...session, f, cash };
}

describe('recording', () => {
  it('needs a category of the right kind', async () => {
    const { f, cash } = await setup();
    const missing = await f.record({ type: 'EXPENSE', accountId: cash, amount: 100 }).expect(400);
    expect(missing.body.error.details.reason).toBe('REQUIRED');

    const wrongKind = await f
      .record({
        type: 'EXPENSE',
        accountId: cash,
        amount: 100,
        categoryId: await f.categoryId('salary'),
      })
      .expect(400);
    expect(wrongKind.body.error.details.reason).toBe('KIND_MISMATCH');
  });

  it('asks what an "other" expense was for', async () => {
    const { f, cash } = await setup();
    const other = await f.categoryId('other_expense');
    const refused = await f
      .record({ type: 'EXPENSE', accountId: cash, amount: 100, categoryId: other })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('NOTE_REQUIRED');
    await f
      .record({ type: 'EXPENSE', accountId: cash, amount: 100, categoryId: other, note: 'هدية' })
      .expect(201);
  });

  it('refuses amounts that are zero, fractional or in the future', async () => {
    const { f, cash } = await setup();
    const food = await f.categoryId('food');
    await f.record({ type: 'EXPENSE', accountId: cash, amount: 0, categoryId: food }).expect(400);
    await f.record({ type: 'EXPENSE', accountId: cash, amount: 1.5, categoryId: food }).expect(400);
    const future = new Date(Date.now() + 3 * DAY).toISOString();
    const refused = await f
      .record({
        type: 'EXPENSE',
        accountId: cash,
        amount: 100,
        categoryId: food,
        occurredAt: future,
      })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('FUTURE_DATE');
  });

  it('checks transfers: two accounts, no category, a rate between currencies', async () => {
    const { f, cash } = await setup();
    const usd = await f.account({ name: 'Payoneer', kind: 'WALLET', currency: 'USD' });

    const same = await f
      .record({ type: 'TRANSFER', accountId: cash, toAccountId: cash, amount: 100 })
      .expect(400);
    expect(same.body.error.details.reason).toBe('SAME_ACCOUNT');

    const noRate = await f
      .record({ type: 'TRANSFER', accountId: cash, toAccountId: usd, amount: 50_000 })
      .expect(400);
    expect(noRate.body.error.details.field).toBe('toAmount');

    await f
      .record({
        type: 'TRANSFER',
        accountId: cash,
        toAccountId: usd,
        amount: 50_000,
        toAmount: 1_000,
      })
      .expect(201);
    expect(await f.balance(usd)).toBe(1_000);
    expect(await f.balance(cash)).toBe(950_000);
  });

  it('suggests the InstaPay fee: 0.1%, at least 0.50 and at most 20 pounds', async () => {
    const { f } = await setup();
    const instapay = await f.account({ kind: 'WALLET', institution: 'instapay' });
    const bank = await f.account({ kind: 'BANK', institution: 'cib' });
    const quote = (account: string, amount: number) =>
      f
        .auth(http.get(`/v1/transactions/transfer-fee?accountId=${account}&amount=${amount}`))
        .expect(200);

    expect((await quote(instapay, 200_000)).body).toMatchObject({ fee: 200, rule: 'INSTAPAY' });
    expect((await quote(instapay, 10_000)).body.fee).toBe(50);
    expect((await quote(instapay, 9_000_000)).body.fee).toBe(2_000);
    expect((await quote(bank, 200_000)).body).toMatchObject({ fee: 0, rule: null });
  });

  it('quotes the rate inputs and the source balance once the amount and fee leave', async () => {
    const { f } = await setup();
    const instapay = await f.account({
      kind: 'WALLET',
      institution: 'instapay',
      openingBalance: 1_000_000,
    });
    const bank = await f.account({ kind: 'BANK', institution: 'cib', openingBalance: 500_000 });
    const quote = (account: string, amount: number) =>
      f
        .auth(http.get(`/v1/transactions/transfer-fee?accountId=${account}&amount=${amount}`))
        .expect(200);

    expect((await quote(instapay, 200_000)).body).toEqual({
      fee: 200,
      rule: 'INSTAPAY',
      rateBasisPoints: 10,
      minFee: 50,
      maxFee: 2_000,
      balanceAfter: 799_800,
    });
    expect((await quote(bank, 600_000)).body).toEqual({
      fee: 0,
      rule: null,
      rateBasisPoints: null,
      minFee: null,
      maxFee: null,
      balanceAfter: -100_000,
    });
  });

  it('shows the last four digits of an account on every transaction reference', async () => {
    const { f } = await setup();
    const card = await f.account({ kind: 'BANK', institution: 'cib', last4: '4821' });
    const plain = await f.account({ name: 'محفظة' });
    const moved = await f
      .record({ type: 'TRANSFER', accountId: card, toAccountId: plain, amount: 1_000 })
      .expect(201);
    expect(moved.body.account.numberLast4).toBe('4821');
    expect(moved.body.toAccount.numberLast4).toBeNull();
    const listed = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(listed.body.items[0].account.numberLast4).toBe('4821');
  });
});

describe('daily totals', () => {
  it('nets income against spending per day and leaves out transfers and debt movements', async () => {
    const { f, cash } = await setup();
    const wallet = await f.account({ name: 'محفظة' });
    const today = startOfToday().getTime();
    const at = (offsetMs: number) => new Date(today + offsetMs).toISOString();
    const HOUR = 3_600_000;

    await f.expense(cash, 10_000, 'food', { occurredAt: at(2 * HOUR) });
    await f.expense(cash, 4_000, 'transport', { occurredAt: at(3 * HOUR) });
    await f.income(cash, 50_000, 'salary', { occurredAt: at(HOUR) });
    await f
      .record({
        type: 'TRANSFER',
        accountId: cash,
        toAccountId: wallet,
        amount: 99_000,
        fee: 500,
        occurredAt: at(HOUR),
      })
      .expect(201);
    await f.expense(cash, 2_000, 'food', { occurredAt: at(-2 * HOUR) });
    const lent = await f.person('منى');
    await f.debt(lent, { accountId: cash, amount: 30_000, occurredAt: at(2 * HOUR) });

    const { body } = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(body.days).toEqual([
      { date: dateKey(new Date(today)), income: 50_000, spending: 14_500, net: 35_500 },
      { date: dateKey(new Date(today - 2 * HOUR)), income: 0, spending: 2_000, net: -2_000 },
    ]);
    expect(body.totals).toMatchObject({ income: 50_000, spending: 16_500, net: 33_500 });
  });

  it('totals the whole day even when the page shows only part of it', async () => {
    const { f, cash } = await setup();
    const noon = startOfToday().getTime() + 3_600_000;
    for (const [index, amount] of [1_000, 2_000, 3_000].entries()) {
      await f.expense(cash, amount, 'food', { occurredAt: new Date(noon + index).toISOString() });
    }
    const { body } = await f.auth(http.get('/v1/transactions?pageSize=1')).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.days).toEqual([
      { date: dateKey(startOfToday()), income: 0, spending: 6_000, net: -6_000 },
    ]);
  });

  it('subtracts refunds and counts only the main currency', async () => {
    const { f, cash } = await setup();
    const usd = await f.account({ name: 'دولار', currency: 'USD' });
    const noon = new Date(startOfToday().getTime() + 3_600_000).toISOString();
    const spent = await f.expense(cash, 10_000, 'food', { occurredAt: noon });
    await f.expense(usd, 7_000, 'food', { occurredAt: noon });
    await f
      .auth(http.post(`/v1/transactions/${spent.id}/refund`))
      .send({ amount: 3_000, occurredAt: noon })
      .expect(201);
    const { body } = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(body.days).toEqual([
      { date: dateKey(startOfToday()), income: 0, spending: 7_000, net: -7_000 },
    ]);
  });

  it('is empty when nothing matches', async () => {
    const { f } = await setup();
    const { body } = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(body.days).toEqual([]);
  });
});

describe('listing', () => {
  it('filters by type, account, category with subcategories, text and amount', async () => {
    const { f, cash } = await setup();
    const wallet = await f.account({ name: 'فودافون كاش', kind: 'WALLET' });
    const food = await f.categoryId('food');
    const sub = await f
      .auth(http.post('/v1/categories'))
      .send({ name: 'قهوة', kind: 'EXPENSE', icon: 'coffee', tone: 'amber', parentId: food })
      .expect(201);

    await f.expense(cash, 18_500, 'food', { title: 'طلبات' });
    await f
      .record({
        type: 'EXPENSE',
        accountId: cash,
        amount: 6_500,
        categoryId: sub.body.id,
        title: 'كافيه',
      })
      .expect(201);
    await f.expense(cash, 35_000, 'transport', { title: 'بنزين' });
    await f.income(cash, 1_200_000);
    await f
      .record({ type: 'TRANSFER', accountId: cash, toAccountId: wallet, amount: 50_000 })
      .expect(201);

    const get = async (query: string) =>
      (await f.auth(http.get(`/v1/transactions?${query}`)).expect(200)).body as {
        total: number;
        items: { title: string | null }[];
        totals: { income: number; spending: number; net: number };
      };

    expect((await get('')).total).toBe(5);
    expect((await get('type=EXPENSE')).total).toBe(3);
    expect((await get(`accountId=${wallet}`)).total).toBe(1);
    expect((await get(`categoryId=${food}`)).total).toBe(2);
    expect((await get(`q=${encodeURIComponent('بنزين')}`)).items[0]?.title).toBe('بنزين');
    expect((await get(`q=${encodeURIComponent('١٨٥')}`)).items[0]?.title).toBe('طلبات');
    expect((await get('minAmount=10000&maxAmount=40000')).total).toBe(2);

    const all = await get('');
    expect(all.totals).toEqual({
      currency: 'EGP',
      income: 1_200_000,
      spending: 60_000,
      net: 1_140_000,
    });
  });

  it('pages newest first', async () => {
    const { f, cash } = await setup();
    for (let day = 3; day >= 1; day--) {
      await f.expense(cash, day * 100, 'food', {
        occurredAt: new Date(Date.now() - day * DAY).toISOString(),
      });
    }
    const page = await f.auth(http.get('/v1/transactions?pageSize=2&page=1')).expect(200);
    expect(page.body.items.map((t: { amount: number }) => t.amount)).toEqual([100, 200]);
    expect(page.body.total).toBe(3);
  });

  it('shows full free history and counts hidden transactions under an explicit limit', async () => {
    const { f, cash, bearer } = await setup();
    await f.expense(cash, 1_000, 'food', {
      occurredAt: new Date(Date.now() - 100 * DAY).toISOString(),
    });
    await f.expense(cash, 2_000);

    const free = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(free.body.total).toBe(2);
    expect(free.body.history).toEqual({ limitedFrom: null, hiddenCount: 0 });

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
    const limited = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(limited.body.total).toBe(1);
    expect(limited.body.history.hiddenCount).toBe(1);
    expect(limited.body.history.limitedFrom).not.toBeNull();

    await http.post('/v1/subscription/trial').set('Authorization', bearer).expect(201);
    const premium = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(premium.body.total).toBe(2);
    expect(premium.body.history).toEqual({ limitedFrom: null, hiddenCount: 0 });
  });
});

describe('changing', () => {
  it('keeps independent concurrent edits and refuses to move refunded expenses', async () => {
    const { f, cash } = await setup();
    const other = await f.account({ name: 'بنك' });
    const { id } = await f.expense(cash, 10_000);
    await Promise.all([
      f
        .auth(http.patch(`/v1/transactions/${id}`))
        .send({ amount: 12_000 })
        .expect(200),
      f
        .auth(http.patch(`/v1/transactions/${id}`))
        .send({ title: 'مشتريات' })
        .expect(200),
    ]);
    const updated = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(updated.body).toMatchObject({ amount: 12_000, title: 'مشتريات' });
    await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ amount: 2_000 })
      .expect(201);
    const moved = await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ accountId: other })
      .expect(400);
    expect(moved.body.error.details.reason).toBe('NOT_EDITABLE');
    expect(await f.balance(cash)).toBe(990_000);
  });

  it('validates future dates on refunds and edits', async () => {
    const { f, cash } = await setup();
    const { id } = await f.expense(cash, 10_000);
    const future = new Date(Date.now() + 3 * DAY).toISOString();
    const refused = await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ occurredAt: future })
      .expect(400);
    expect(refused.body.error.details.reason).toBe('FUTURE_DATE');
    const refund = await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ amount: 1_000 })
      .expect(201);
    const edit = await f
      .auth(http.patch(`/v1/transactions/${refund.body.id}`))
      .send({ occurredAt: future })
      .expect(400);
    expect(edit.body.error.details.reason).toBe('FUTURE_DATE');
  });

  it('edits an expense and moves the balance with it', async () => {
    const { f, cash } = await setup();
    const { id } = await f.expense(cash, 10_000);
    const updated = await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ amount: 12_500, note: 'مع الشاي' })
      .expect(200);
    expect(updated.body).toMatchObject({ amount: 12_500, note: 'مع الشاي' });
    expect(await f.balance(cash)).toBe(1_000_000 - 12_500);
  });

  it('refunds part, then the rest, and never more', async () => {
    const { f, cash } = await setup();
    const { id } = await f.expense(cash, 10_000, 'shopping', { title: 'كارفور' });

    const part = await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ amount: 4_000 })
      .expect(201);
    expect(part.body).toMatchObject({
      type: 'REFUND',
      amount: 4_000,
      title: 'كارفور',
      refundOfId: id,
    });
    const food = await f.categoryId('food');
    await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ categoryId: food })
      .expect(200);
    const recategorized = await f.auth(http.get(`/v1/transactions/${part.body.id}`)).expect(200);
    expect(recategorized.body.category.id).toBe(food);

    const tooMuch = await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({ amount: 7_000 })
      .expect(400);
    expect(tooMuch.body.error.details.max).toBe(6_000);

    const rest = await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({})
      .expect(201);
    expect(rest.body.amount).toBe(6_000);
    await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({})
      .expect(409);

    const original = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(original.body.refundedAmount).toBe(10_000);
    expect(await f.balance(cash)).toBe(1_000_000);

    const lower = await f
      .auth(http.patch(`/v1/transactions/${id}`))
      .send({ amount: 5_000 })
      .expect(400);
    expect(lower.body.error.details.reason).toBe('BELOW_REFUNDED');

    const editRefund = await f
      .auth(http.patch(`/v1/transactions/${part.body.id}`))
      .send({ accountId: cash })
      .expect(400);
    expect(editRefund.body.error.details.reason).toBe('NOT_EDITABLE');

    const above = await f
      .auth(http.patch(`/v1/transactions/${part.body.id}`))
      .send({ amount: 4_001 })
      .expect(400);
    expect(above.body.error.details).toMatchObject({ reason: 'ABOVE_REMAINING', max: 4_000 });
    await f
      .auth(http.patch(`/v1/transactions/${part.body.id}`))
      .send({ amount: 1_000 })
      .expect(200);
    expect(await f.balance(cash)).toBe(997_000);
    const corrected = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(corrected.body.refundedAmount).toBe(7_000);

    await f.auth(http.delete(`/v1/transactions/${id}`)).expect(204);
    const left = await f.auth(http.get('/v1/transactions')).expect(200);
    expect(left.body.total).toBe(0);
  });

  it('only refunds expenses', async () => {
    const { f, cash } = await setup();
    const { id } = await f.income(cash, 5_000);
    await f
      .auth(http.post(`/v1/transactions/${id}/refund`))
      .send({})
      .expect(409);
  });

  it('bulk deletes and recategorizes only what the user owns and what fits', async () => {
    const { f, cash } = await setup();
    const a = await f.expense(cash, 100);
    const b = await f.expense(cash, 200);
    const salary = await f.income(cash, 300);
    const stranger = await signIn('01033333333');
    const theirs = await finance(http, stranger.bearer).expense(
      await finance(http, stranger.bearer).account(),
      400,
    );

    const moved = await f
      .auth(http.post('/v1/transactions/bulk-categorize'))
      .send({ ids: [a.id, b.id, salary.id], categoryId: await f.categoryId('fun') })
      .expect(200);
    expect(moved.body.count).toBe(2);

    const deleted = await f
      .auth(http.post('/v1/transactions/bulk-delete'))
      .send({ ids: [a.id, theirs.id] })
      .expect(200);
    expect(deleted.body.count).toBe(1);
    await http
      .get(`/v1/transactions/${theirs.id}`)
      .set('Authorization', stranger.bearer)
      .expect(200);
  });

  it('keeps refunds in the original expense category during bulk categorization', async () => {
    const { f, cash } = await setup();
    const expense = await f.expense(cash, 10_000);
    const refund = await f
      .auth(http.post('/v1/transactions/' + expense.id + '/refund'))
      .send({ amount: 4_000 })
      .expect(201);
    const categoryId = await f.categoryId('fun');
    await f
      .auth(http.post('/v1/transactions/bulk-categorize'))
      .send({ ids: [refund.body.id], categoryId })
      .expect(400);
    await f
      .auth(http.post('/v1/transactions/bulk-categorize'))
      .send({ ids: [expense.id], categoryId })
      .expect(200);
    const updated = await f
      .auth(http.get('/v1/transactions/' + (refund.body.id as string)))
      .expect(200);
    expect(updated.body.category.id).toBe(categoryId);
  });
});

describe('categories', () => {
  it('moves transactions to "other" when a category is deleted, and protects "other"', async () => {
    const { f, cash } = await setup();
    const custom = await f
      .auth(http.post('/v1/categories'))
      .send({ name: 'جيم', kind: 'EXPENSE', icon: 'heart', tone: 'red' })
      .expect(201);
    const { id } = await f
      .record({ type: 'EXPENSE', accountId: cash, amount: 50_000, categoryId: custom.body.id })
      .expect(201)
      .then((r) => r.body as { id: string });

    await f.auth(http.delete(`/v1/categories/${custom.body.id}`)).expect(204);
    const moved = await f.auth(http.get(`/v1/transactions/${id}`)).expect(200);
    expect(moved.body.category.key).toBe('other_expense');

    const other = await f.categoryId('other_expense');
    await f.auth(http.delete(`/v1/categories/${other}`)).expect(409);
    await f
      .auth(http.patch(`/v1/categories/${other}`))
      .send({ archived: true })
      .expect(409);
    await f
      .auth(http.patch(`/v1/categories/${other}`))
      .send({ name: 'متفرقات' })
      .expect(200);
  });
});

describe('entries on archived accounts and categories', () => {
  it('can still change words, and money only on an active account', async () => {
    const { bearer } = await signIn('01033333334');
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 100_000 });
    const category = await f
      .auth(http.post('/v1/categories'))
      .send({ name: 'جيم', kind: 'EXPENSE', icon: 'heart', tone: 'red' })
      .expect(201)
      .then((r) => r.body.id as string);
    const entry = { type: 'EXPENSE', accountId: cash, amount: 5_000, categoryId: category };
    const id = await f
      .record(entry)
      .expect(201)
      .then((r) => r.body.id as string);
    const edit = (body: object) => f.auth(http.patch(`/v1/transactions/${id}`)).send(body);

    await f
      .auth(http.patch(`/v1/categories/${category}`))
      .send({ archived: true })
      .expect(200);
    await edit({ accountId: cash, amount: 6_000, categoryId: category, note: 'شهر' }).expect(200);
    await f.record(entry).expect(400);

    await f
      .auth(http.patch(`/v1/accounts/${cash}`))
      .send({ archived: true })
      .expect(200);
    const words = await edit({ accountId: cash, amount: 6_000, note: 'شهرين' }).expect(200);
    expect(words.body).toMatchObject({ note: 'شهرين', amount: 6_000 });
    const money = await edit({ amount: 7_000 }).expect(400);
    expect(money.body.error.details).toMatchObject({ field: 'accountId', reason: 'ARCHIVED' });
  });
});

describe('debt movements', () => {
  it('rejects DEBT_OUT and DEBT_IN as a type to record', async () => {
    const { bearer } = await signIn('01033333333');
    const f = finance(http, bearer);
    const cash = await f.account();
    await f.record({ type: 'DEBT_IN', accountId: cash, amount: 100 }).expect(400);
    await f.record({ type: 'DEBT_OUT', accountId: cash, amount: 100 }).expect(400);
  });
});

describe('what manages a transaction', () => {
  it('names the split, bill payment or debt that keeps it from being deleted', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 1_000_000 });
    const plain = await f.expense(cash, 1_000);
    await f
      .auth(http.post('/v1/splits'))
      .send({
        title: 'عشاء',
        method: 'EQUAL',
        subtotal: 60_000,
        accountId: cash,
        participants: [
          { key: 'me', name: 'أنا', isMe: true },
          { key: 'a', name: 'منى' },
        ],
      })
      .expect(201);
    const bill = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'BILL',
        name: 'النت',
        amount: 5_000,
        frequency: 'MONTHLY',
        nextDueDate: '2027-01-15',
        accountId: cash,
      })
      .expect(201);
    const paid = await f
      .auth(http.post(`/v1/recurring/${bill.body.id}/pay`))
      .send({})
      .expect(201);
    expect(paid.body.transaction.managedBy).toBe('RECURRING');
    await f.debt(await f.person(), { accountId: cash });

    const { body } = await f.auth(http.get('/v1/transactions')).expect(200);
    const items = body.items as {
      id: string;
      type: string;
      amount: number;
      managedBy: string | null;
    }[];
    const managers = Object.fromEntries(
      items.map((item) => [`${item.type} ${item.amount}`, item.managedBy]),
    );
    expect(managers).toEqual({
      'EXPENSE 1000': null,
      'EXPENSE 30000': 'SPLIT',
      'DEBT_OUT 30000': 'DEBT',
      'EXPENSE 5000': 'RECURRING',
      'DEBT_OUT 100000': 'DEBT',
    });
    for (const item of items) {
      const single = await f.auth(http.get(`/v1/transactions/${item.id}`)).expect(200);
      expect(single.body.managedBy).toBe(item.managedBy);
      await f
        .auth(http.delete(`/v1/transactions/${item.id}`))
        .expect(item.id === plain.id ? 204 : 409);
    }
  });

  it('keeps the split rules for an expense that is also a bill payment', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    const cash = await f.account({ openingBalance: 1_000_000 });
    const bank = await f.account({ name: 'بنك' });
    const created = await f
      .auth(http.post('/v1/splits'))
      .send({
        title: 'إيجار',
        method: 'EQUAL',
        subtotal: 60_000,
        accountId: cash,
        participants: [
          { key: 'me', name: 'أنا', isMe: true },
          { key: 'a', name: 'منى' },
        ],
      })
      .expect(201);
    const { transactionId } = await db.splitBill.findUniqueOrThrow({
      where: { id: created.body.id as string },
    });
    const bill = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'BILL',
        name: 'إيجار',
        amount: 30_000,
        frequency: 'MONTHLY',
        nextDueDate: '2027-01-15',
        accountId: cash,
      })
      .expect(201);
    await db.recurringOccurrence.create({
      data: {
        recurringId: bill.body.id as string,
        dueDate: new Date('2026-12-15T00:00:00Z'),
        status: 'PAID',
        amount: 30_000n,
        transactionId,
      },
    });
    const url = `/v1/transactions/${transactionId}`;
    expect((await f.auth(http.get(url)).expect(200)).body.managedBy).toBe('SPLIT');
    for (const change of [{ accountId: bank }, { amount: 1_000 }]) {
      const refused = await f.auth(http.patch(url)).send(change).expect(409);
      expect(refused.body.error.details.reason).toBe('MANAGED_BY_SPLIT');
    }
    const kept = await f.auth(http.delete(url)).expect(409);
    expect(kept.body.error.details.reason).toBe('MANAGED_BY_SPLIT');
    expect(
      await db.transaction.count({ where: { userId: user.id, id: transactionId ?? '' } }),
    ).toBe(1);
    expect(await f.balance(bank)).toBe(0);
  });
});
