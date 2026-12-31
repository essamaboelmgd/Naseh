import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

async function setup(phone?: string) {
  const { bearer, user } = await signIn(phone);
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  return { f, cash, userId: user.id };
}

type Finance = ReturnType<typeof finance>;

const people = (...names: string[]) => [
  { key: 'me', name: 'أنا', isMe: true },
  ...names.map((name) => ({ key: name, name })),
];

const createSplit = (f: Finance, body: Record<string, unknown>) =>
  f.auth(http.post('/v1/splits')).send({ title: 'عشاء', ...body });

const sum = (shares: { share: number }[]) => shares.reduce((total, p) => total + p.share, 0);

describe('share math', () => {
  it('splits 1000 equally among 3 with 14% tax and 12% service so shares add up to the total', async () => {
    const { f } = await setup();
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 100_000,
      taxPercent: 14,
      servicePercent: 12,
      participants: people('منى', 'سامي').map(({ key, ...rest }) => ({ key, ...rest })),
    }).expect(201);
    const split = response.body;
    expect(split).toMatchObject({
      subtotal: 100_000,
      taxPercent: 14,
      servicePercent: 12,
      taxAmount: 14_000,
      serviceAmount: 12_000,
      total: 126_000,
      currency: 'EGP',
      method: 'EQUAL',
    });
    expect(split.participants.map((p: { share: number }) => p.share)).toEqual([
      42_000, 42_000, 42_000,
    ]);
    expect(sum(split.participants)).toBe(split.total);
  });

  it('hands out leftover piastres so odd amounts still add up exactly', async () => {
    const { f } = await setup();
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 100_001,
      taxPercent: 14.5,
      servicePercent: 12,
      participants: people('أ', 'ب', 'ج', 'د', 'هـ', 'و'),
    }).expect(201);
    expect(sum(response.body.participants)).toBe(response.body.total);
    expect(response.body.taxPercent).toBe(14.5);
    const shares = response.body.participants.map((p: { share: number }) => p.share);
    expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
  });

  it('shares each item among its assignees, including one item shared by two', async () => {
    const { f } = await setup();
    const response = await createSplit(f, {
      method: 'ITEMS',
      participants: people('منى', 'سامي', 'علي'),
      items: [
        { name: 'بيتزا', price: 9_000, assignees: ['منى', 'سامي'] },
        { name: 'سلطة', price: 3_000, assignees: ['me'] },
        { name: 'كولا', price: 2_000, quantity: 2, assignees: ['علي'] },
      ],
    }).expect(201);
    const split = response.body;
    expect(split.subtotal).toBe(16_000);
    expect(split.total).toBe(16_000);
    const byName = Object.fromEntries(
      split.participants.map((p: { name: string; share: number }) => [p.name, p.share]),
    );
    expect(byName).toEqual({ أنا: 3_000, منى: 4_500, سامي: 4_500, علي: 4_000 });
    expect(split.items).toHaveLength(3);
    expect(split.items[0].assignees).toHaveLength(2);
  });

  it('applies tax and service to item shares in proportion and still adds up', async () => {
    const { f } = await setup();
    const response = await createSplit(f, {
      method: 'ITEMS',
      taxPercent: 14,
      servicePercent: 12,
      participants: people('منى', 'سامي'),
      items: [
        { name: 'أ', price: 3_333, assignees: ['me', 'منى', 'سامي'] },
        { name: 'ب', price: 1_777, assignees: ['منى'] },
        { name: 'ج', price: 9_999, assignees: ['سامي', 'me'] },
      ],
    }).expect(201);
    const split = response.body;
    expect(split.total).toBe(15_109 + 2_115 + 1_813);
    expect(sum(split.participants)).toBe(split.total);
  });

  it('rejects splits that cannot add up', async () => {
    const { f } = await setup();
    const reasonOf = async (body: Record<string, unknown>) =>
      (await createSplit(f, body).expect(400)).body.error.details?.reason as string;

    expect(
      await reasonOf({
        method: 'EQUAL',
        subtotal: 1_000,
        participants: people('أ').slice(1).concat({ key: 'ب', name: 'ب' }),
      }),
    ).toBe('ONE_ME_REQUIRED');
    expect(await reasonOf({ method: 'EQUAL', participants: people('أ') })).toBe('REQUIRED');
    expect(await reasonOf({ method: 'ITEMS', participants: people('أ') })).toBe('REQUIRED');
    expect(
      await reasonOf({
        method: 'ITEMS',
        participants: people('أ'),
        items: [{ name: 'x', price: 100, assignees: ['غريب'] }],
      }),
    ).toBe('UNKNOWN_PARTICIPANT');
    expect(
      await reasonOf({
        method: 'EQUAL',
        subtotal: 1_000,
        taxPercent: 1.234,
        participants: people('أ'),
      }),
    ).toBe('PRECISION');
    await createSplit(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      taxPercent: 31,
      participants: people('أ'),
    }).expect(400);
    await createSplit(f, {
      method: 'ITEMS',
      participants: people('أ'),
      items: [{ name: 'x', price: 100, assignees: [] }],
    }).expect(400);
  });
});

describe('preview', () => {
  const preview = (f: Finance, body: Record<string, unknown>) =>
    f.auth(http.post('/v1/splits/preview')).send(body);

  it('matches what saving the same split produces, without saving anything', async () => {
    const { f } = await setup();
    const body = {
      method: 'ITEMS',
      taxPercent: 14,
      servicePercent: 12,
      participants: people('منى', 'سامي'),
      items: [
        { name: 'بيتزا', price: 9_001, assignees: ['منى', 'سامي'] },
        { name: 'سلطة', price: 3_000, assignees: ['me'] },
        { name: 'كولا', price: 2_001, quantity: 2, assignees: ['سامي'] },
      ],
    };
    const quoted = (await preview(f, body).expect(200)).body;
    const saved = (await createSplit(f, body).expect(201)).body;

    expect(quoted).toMatchObject({
      subtotal: saved.subtotal,
      taxAmount: saved.taxAmount,
      serviceAmount: saved.serviceAmount,
      total: saved.total,
    });
    expect(quoted.shares).toEqual(
      saved.participants.map((p: { name: string; share: number }, index: number) => ({
        key: body.participants[index]?.key,
        share: p.share,
      })),
    );
    expect(sum(quoted.shares)).toBe(quoted.total);

    const list = await f.auth(http.get('/v1/splits')).expect(200);
    expect(list.body.items).toHaveLength(1);
  });

  it('splits an equal bill with the leftover piastres on the first people', async () => {
    const { f } = await setup();
    const { body } = await preview(f, {
      method: 'EQUAL',
      subtotal: 100_001,
      taxPercent: 14,
      servicePercent: 12,
      participants: people('أ', 'ب'),
    }).expect(200);
    expect(body).toMatchObject({ subtotal: 100_001, taxAmount: 14_000, serviceAmount: 12_000 });
    expect(body.total).toBe(126_001);
    expect(body.shares).toEqual([
      { key: 'me', share: 42_001 },
      { key: 'أ', share: 42_000 },
      { key: 'ب', share: 42_000 },
    ]);
  });

  it('refuses what saving would refuse, and needs a signed-in user', async () => {
    const { f } = await setup();
    const refused = await preview(f, { method: 'EQUAL', participants: people('أ') }).expect(400);
    expect(refused.body.error.details.reason).toBe('REQUIRED');
    const oneSided = await preview(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      participants: [
        { key: 'a', name: 'أ' },
        { key: 'b', name: 'ب' },
      ],
    }).expect(400);
    expect(oneSided.body.error.details.reason).toBe('ONE_ME_REQUIRED');
    await http
      .post('/v1/splits/preview')
      .send({ method: 'EQUAL', subtotal: 1_000, participants: people('أ') })
      .expect(401);
  });
});

describe('recording money', () => {
  it('records the own share as an expense and the rest as lent money leaving the account', async () => {
    const { f, cash } = await setup();
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 100_000,
      participants: people('منى', 'سامي', 'علي'),
      accountId: cash,
      createPeople: true,
    }).expect(201);
    const split = response.body;

    expect(await f.balance(cash)).toBe(1_000_000 - 100_000);
    expect(split.transactionId).not.toBeNull();

    const transactions = (await f.auth(http.get('/v1/transactions')).expect(200)).body;
    const expense = transactions.items.find((t: { type: string }) => t.type === 'EXPENSE');
    expect(expense).toMatchObject({ amount: 25_000, title: 'عشاء', note: 'عشاء' });
    expect(expense.category.key).toBe('other_expense');
    expect(transactions.items.filter((t: { type: string }) => t.type === 'DEBT_OUT')).toHaveLength(
      3,
    );
    expect(transactions.totals.spending).toBe(25_000);

    const debts = (await f.auth(http.get('/v1/debts')).expect(200)).body;
    expect(debts.items).toHaveLength(3);
    expect(debts.summary.lent).toBe(75_000);
    expect(debts.items.every((d: { direction: string }) => d.direction === 'LENT')).toBe(true);

    const created = (await f.auth(http.get('/v1/people')).expect(200)).body.people;
    expect(created.map((p: { name: string }) => p.name).sort()).toEqual(['سامي', 'علي', 'منى']);
    const linked = split.participants.filter((p: { isMe: boolean }) => !p.isMe);
    expect(
      linked.every(
        (p: { debtId: string | null; personId: string | null }) => p.debtId && p.personId,
      ),
    ).toBe(true);
    expect(split.participants.find((p: { isMe: boolean }) => p.isMe).debtId).toBeNull();
  });

  it('uses the given category and reuses an existing person with the same name', async () => {
    const { f, cash } = await setup();
    const existing = await f.person('منى');
    const food = await f.categoryId('food');
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 40_000,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى' },
        { key: 'b', name: 'كريم', personId: await f.person('كريم') },
      ],
      accountId: cash,
      categoryId: food,
      createPeople: true,
    }).expect(201);
    expect(response.body.category.id).toBe(food);
    const expense = (await f.auth(http.get('/v1/transactions?type=EXPENSE')).expect(200)).body
      .items[0];
    expect(expense.category.id).toBe(food);
    expect((await f.auth(http.get('/v1/people')).expect(200)).body.people).toHaveLength(2);
    expect(response.body.participants[1].personId).toBe(existing);
  });

  it('lends to a participant without a saved person too, taking the whole bill from the account', async () => {
    const { f, cash } = await setup();
    const known = await f.person('منى');
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 90_000,
      participants: [
        { key: 'me', name: 'أنا', isMe: true },
        { key: 'a', name: 'منى', personId: known },
        { key: 'b', name: 'غريب' },
      ],
      accountId: cash,
    }).expect(201);
    const [, withPerson, without] = response.body.participants;
    expect(withPerson.debtId).not.toBeNull();
    expect(without.debtId).not.toBeNull();
    expect((await f.auth(http.get('/v1/people')).expect(200)).body.people).toHaveLength(2);
    expect(await f.balance(cash)).toBe(1_000_000 - 90_000);
  });

  it('moves no money without an account and, when someone else paid, records what the user owes', async () => {
    const { f, cash } = await setup();
    const payer = await f.person('الشيف');
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 60_000,
      participants: people('منى'),
      paidByMe: false,
      paidByPersonId: payer,
    }).expect(201);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect(response.body.transactionId).toBeNull();
    expect((await f.auth(http.get('/v1/transactions')).expect(200)).body.total).toBe(0);

    const debts = (await f.auth(http.get('/v1/debts')).expect(200)).body;
    expect(debts.items).toHaveLength(1);
    expect(debts.items[0]).toMatchObject({
      direction: 'BORROWED',
      amount: 30_000,
      person: { id: payer },
    });

    const wrong = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 60_000,
      participants: people('منى'),
      paidByMe: false,
      accountId: cash,
    }).expect(400);
    expect(wrong.body.error.details.reason).toBe('NOT_ALLOWED');
  });

  it('refuses an account in another currency', async () => {
    const { f } = await setup();
    const usd = await f.account({ kind: 'WALLET', currency: 'USD' });
    const response = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      participants: people('منى'),
      accountId: usd,
    }).expect(400);
    expect(response.body.error.details.reason).toBe('CURRENCY_MISMATCH');
  });
});

describe('managing a split', () => {
  it('lists, renames and returns the public path', async () => {
    const { f } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      participants: people('منى'),
    }).expect(201);
    expect(created.body.publicUrlPath).toBe(`/s/${created.body.publicToken}`);
    expect(created.body.publicToken).toMatch(/^[A-Za-z0-9_-]{22}$/);

    const renamed = await f
      .auth(http.patch(`/v1/splits/${created.body.id}`))
      .send({ title: 'غداء' })
      .expect(200);
    expect(renamed.body.title).toBe('غداء');

    const list = await f.auth(http.get('/v1/splits')).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ title: 'غداء', participantCount: 2 });
    expect(list.body.meta.total).toBe(1);
  });

  it('keeps splits private to their owner', async () => {
    const { f } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      participants: people('منى'),
    }).expect(201);
    const stranger = finance(http, (await signIn('01088888888')).bearer);
    await stranger.auth(http.get(`/v1/splits/${created.body.id}`)).expect(404);
    await stranger.auth(http.delete(`/v1/splits/${created.body.id}`)).expect(404);
  });

  it('settling a participant pays their debt and marks them settled', async () => {
    const { f, cash } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 90_000,
      participants: people('منى', 'سامي'),
      accountId: cash,
      createPeople: true,
    }).expect(201);
    expect(await f.balance(cash)).toBe(910_000);
    const mona = created.body.participants[1];

    const settled = await f
      .auth(http.post(`/v1/splits/${created.body.id}/participants/${mona.id}/settle`))
      .send({ accountId: cash })
      .expect(200);
    expect(settled.body.participants[1].settledAt).not.toBeNull();
    expect(settled.body.participants[2].settledAt).toBeNull();
    expect(await f.balance(cash)).toBe(940_000);
    const debt = await f.auth(http.get(`/v1/debts/${mona.debtId}`)).expect(200);
    expect(debt.body).toMatchObject({ status: 'SETTLED', paid: 30_000 });

    await f
      .auth(http.post(`/v1/splits/${created.body.id}/participants/${mona.id}/settle`))
      .send({})
      .expect(200);
    expect(await f.balance(cash)).toBe(940_000);

    const own = created.body.participants[0];
    await f
      .auth(http.post(`/v1/splits/${created.body.id}/participants/${own.id}/settle`))
      .send({})
      .expect(400);
  });

  it('a share follows its payments: correcting, deleting or paying the debt itself', async () => {
    const { f, cash } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 90_000,
      participants: people('منى', 'سامي'),
      accountId: cash,
      createPeople: true,
    }).expect(201);
    const split = `/v1/splits/${created.body.id}`;
    const mona = created.body.participants[1];
    const debt = `/v1/debts/${mona.debtId}`;
    const settled = async () => {
      const detail = await f.auth(http.get(split)).expect(200);
      const list = await f.auth(http.get('/v1/splits')).expect(200);
      const shared = await http.get(`/v1/public/splits/${created.body.publicToken}`).expect(200);
      const paid = detail.body.participants[1].settledAt !== null;
      expect(list.body.items[0].settledCount).toBe(paid ? 1 : 0);
      expect(shared.body.participants[1].settled).toBe(paid);
      return paid;
    };

    await f
      .auth(http.post(`${split}/participants/${mona.id}/settle`))
      .send({ accountId: cash })
      .expect(200);
    expect(await settled()).toBe(true);
    const payment = (await f.auth(http.get(debt)).expect(200)).body.payments[0].id;

    await f
      .auth(http.patch(`${debt}/payments/${payment}`))
      .send({ amount: 10_000 })
      .expect(200);
    expect(await settled()).toBe(false);

    await f.auth(http.delete(`${debt}/payments/${payment}`)).expect(200);
    expect(await settled()).toBe(false);

    await f
      .auth(http.post(`${debt}/payments`))
      .send({ accountId: cash })
      .expect(201);
    expect(await settled()).toBe(true);
    expect(await f.balance(cash)).toBe(940_000);

    const last = (await f.auth(http.get(debt)).expect(200)).body.payments[0].id;
    await f.auth(http.delete(`${debt}/payments/${last}`)).expect(200);
    await f.auth(http.delete(debt)).expect(204);
    expect(await settled()).toBe(false);
  });

  it('deleting a split removes its debts and expense, once repayments are undone', async () => {
    const { f, cash } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 90_000,
      participants: people('منى', 'سامي'),
      accountId: cash,
      createPeople: true,
    }).expect(201);
    const mona = created.body.participants[1];
    await f
      .auth(http.post(`/v1/splits/${created.body.id}/participants/${mona.id}/settle`))
      .send({ accountId: cash })
      .expect(200);

    const refused = await f.auth(http.delete(`/v1/splits/${created.body.id}`)).expect(409);
    expect(refused.body.error.details.reason).toBe('HAS_PAYMENTS');
    const debt = await f.auth(http.get(`/v1/debts/${mona.debtId}`)).expect(200);
    await f
      .auth(http.delete(`/v1/debts/${mona.debtId}/payments/${debt.body.payments[0].id}`))
      .expect(200);

    await f.auth(http.delete(`/v1/splits/${created.body.id}`)).expect(204);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect((await f.auth(http.get('/v1/transactions')).expect(200)).body.total).toBe(0);
    expect((await f.auth(http.get('/v1/debts')).expect(200)).body.items).toEqual([]);
    expect(await db.splitParticipant.count()).toBe(0);
    await f.auth(http.get(`/v1/splits/${created.body.id}`)).expect(404);
  });
});

describe('public page', () => {
  async function shared() {
    const { f, cash, userId } = await setup();
    await f.auth(http.patch('/v1/me')).send({ name: 'ياسمين' });
    const created = await createSplit(f, {
      method: 'ITEMS',
      taxPercent: 14,
      participants: people('منى', 'سامي'),
      items: [
        { name: 'بيتزا', price: 9_000, assignees: ['منى', 'سامي'] },
        { name: 'سلطة', price: 3_000, assignees: ['me'] },
      ],
      accountId: cash,
      createPeople: true,
    }).expect(201);
    return { f, split: created.body, userId, cash };
  }

  it('shows the bill without any private field and needs no sign-in', async () => {
    const { split, userId, cash } = await shared();
    const response = await http.get(`/v1/public/splits/${split.publicToken}`).expect(200);
    const body = response.body;

    expect(Object.keys(body).sort()).toEqual(
      [
        'items',
        'method',
        'occurredAt',
        'ownerName',
        'participants',
        'servicePercent',
        'taxPercent',
        'title',
        'total',
        'currency',
      ].sort(),
    );
    expect(body).toMatchObject({
      title: 'عشاء',
      currency: 'EGP',
      taxPercent: 14,
      ownerName: expect.any(String),
    });
    expect(body.total).toBe(split.total);
    expect(body.participants).toHaveLength(3);
    expect(Object.keys(body.participants[0]).sort()).toEqual([
      'claimedPaid',
      'id',
      'name',
      'settled',
      'share',
    ]);
    expect(body.items[0]).toEqual({
      name: 'بيتزا',
      price: 9_000,
      quantity: 1,
      assignees: [body.participants[1].id, body.participants[2].id],
    });
    const raw = JSON.stringify(body);
    expect(raw).not.toContain(userId);
    expect(raw).not.toContain(cash);
    expect(raw).not.toContain('debt');
    expect(raw).not.toContain('+20');
  });

  it('falls back to a generic owner name', async () => {
    const { f } = await setup();
    const created = await createSplit(f, {
      method: 'EQUAL',
      subtotal: 1_000,
      participants: people('منى'),
    }).expect(201);
    const response = await http.get(`/v1/public/splits/${created.body.publicToken}`).expect(200);
    expect(response.body.ownerName).toBe('صاحب الفاتورة');
  });

  it('lets a participant say they paid, once, and the owner sees it', async () => {
    const { f, split } = await shared();
    const mona = split.participants[1];
    const path = `/v1/public/splits/${split.publicToken}/participants/${mona.id}/claim`;

    const first = await http.post(path).expect(200);
    expect(first.body.participants[1]).toMatchObject({ claimedPaid: true, settled: false });
    const stamp = (await f.auth(http.get(`/v1/splits/${split.id}`)).expect(200)).body
      .participants[1].claimedPaidAt;
    expect(stamp).not.toBeNull();

    await http.post(path).expect(200);
    const again = (await f.auth(http.get(`/v1/splits/${split.id}`)).expect(200)).body;
    expect(again.participants[1].claimedPaidAt).toBe(stamp);
    const list = await f.auth(http.get('/v1/splits')).expect(200);
    expect(list.body.items[0].claimedCount).toBe(1);

    await http
      .post(`/v1/public/splits/${split.publicToken}/participants/${split.participants[0].id}/claim`)
      .expect(404);
    await http
      .post(`/v1/public/splits/${split.publicToken}/participants/${crypto.randomUUID()}/claim`)
      .expect(404);
  });

  it('answers 404 for an unknown token and stops working after the token is replaced', async () => {
    const { f, split } = await shared();
    await http.get('/v1/public/splits/does-not-exist-token').expect(404);
    await http
      .post(`/v1/public/splits/does-not-exist-token/participants/${split.participants[1].id}/claim`)
      .expect(404);

    const replaced = await f.auth(http.post(`/v1/splits/${split.id}/token`)).expect(200);
    expect(replaced.body.publicToken).not.toBe(split.publicToken);
    await http.get(`/v1/public/splits/${split.publicToken}`).expect(404);
    await http.get(`/v1/public/splits/${replaced.body.publicToken}`).expect(200);
  });

  it('shows a participant as settled after the owner confirms', async () => {
    const { f, split } = await shared();
    const mona = split.participants[1];
    await f
      .auth(http.post(`/v1/splits/${split.id}/participants/${mona.id}/settle`))
      .send({})
      .expect(200);
    const response = await http.get(`/v1/public/splits/${split.publicToken}`).expect(200);
    expect(response.body.participants[1].settled).toBe(true);
  });
});
