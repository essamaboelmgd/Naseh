import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, container } = useTestApp();
const candidate = {
  source: 'SMS',
  sender: 'BANK',
  type: 'EXPENSE',
  amount: 12505,
  currency: 'EGP',
  occurredAt: '2026-01-15T10:00:00Z',
  title: 'Market',
};

describe('capture review', () => {
  it('previews a selected SMS without creating a candidate or moving money', async () => {
    const body = {
      sender: 'CIB',
      text: 'Your card was charged EGP 640.50',
      receivedAt: '2026-01-15T10:00:00Z',
    };
    await http.post('/v1/capture/sms/preview').send(body).expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    const result = await f.auth(http.post('/v1/capture/sms/preview')).send(body).expect(200);
    expect(result.body.candidate).toMatchObject({
      source: 'SMS',
      type: 'EXPENSE',
      amount: 64050,
      currency: 'EGP',
      sender: 'CIB',
    });
    expect(await db.captureCandidate.count()).toBe(0);
    expect(await db.transaction.count()).toBe(0);
  });

  it('stages without money movement, deduplicates per user and confirms exactly once concurrently', async () => {
    await http.get('/v1/capture').expect(401);
    const session = await signIn();
    const f = finance(http, session.bearer);
    const accountId = await f.account({ openingBalance: 100000 });
    const categoryId = await f.categoryId('food');
    const stage = () =>
      f.auth(http.post('/v1/capture/import')).send({ items: [candidate, candidate] });
    const result = await stage().expect(200);
    expect(result.body.duplicateCount).toBe(1);
    const id = result.body.items[0].id as string;
    expect((await stage().expect(200)).body.duplicateCount).toBe(2);
    expect(await f.balance(accountId)).toBe(100000);
    const other = await signIn('01112345678');
    const g = finance(http, other.bearer);
    expect(
      (
        await g
          .auth(http.post('/v1/capture/import'))
          .send({ items: [candidate] })
          .expect(200)
      ).body.items,
    ).toHaveLength(1);
    const body = { accountId, categoryId, amount: candidate.amount, type: candidate.type };
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({ ...body, type: 'TRANSFER' })
      .expect(400);
    await g
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send(body)
      .expect(404);
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({ ...body, categoryId: await f.categoryId('salary') })
      .expect(400);
    expect(await f.balance(accountId)).toBe(100000);
    const confirm = () =>
      f
        .auth(http.post('/v1/capture/' + id + '/confirm'))
        .send(body)
        .expect(200);
    const [a, b] = await Promise.all([confirm(), confirm()]);
    expect(a.body.transactionId).toBe(b.body.transactionId);
    expect(a.body.status).toBe('CONFIRMED');
    expect(await db.transaction.count({ where: { userId: session.user.id } })).toBe(1);
    expect(await f.balance(accountId)).toBe(87495);
    await f.auth(http.post('/v1/capture/' + id + '/dismiss')).expect(409);
  });

  it('enforces features, sender quotas, validation and terminal dismissal', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const stage = (items: unknown[]) => f.auth(http.post('/v1/capture/import')).send({ items });
    await stage([{ ...candidate, source: 'RECEIPT', sender: undefined }]).expect(402);
    await stage([{ ...candidate, source: 'STATEMENT', sender: undefined }]).expect(402);
    await stage([{ ...candidate, amount: 1.5 }]).expect(400);
    const id = (await stage([candidate]).expect(200)).body.items[0].id as string;
    await stage([{ ...candidate, sender: 'OTHER' }]).expect(402);
    expect(
      (await f.auth(http.post('/v1/capture/' + id + '/dismiss')).expect(200)).body.status,
    ).toBe('DISMISSED');
    const accountId = await f.account();
    await f
      .auth(http.post('/v1/capture/' + id + '/confirm'))
      .send({
        accountId,
        categoryId: await f.categoryId('food'),
        amount: 100,
        type: 'EXPENSE',
      })
      .expect(409);
    expect(await db.transaction.count()).toBe(0);
  });

  it('filters the review queue by source before pagination', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    await f
      .auth(http.post('/v1/capture/import'))
      .send({ items: [candidate, { ...candidate, source: 'VOICE', sender: undefined }] })
      .expect(200);
    const result = await f
      .auth(http.get('/v1/capture'))
      .query({ source: 'VOICE', page: 1, pageSize: 1 })
      .expect(200);
    expect(result.body.total).toBe(1);
    expect(result.body.items[0].source).toBe('VOICE');
  });

  it('maps exact signed CSV amounts, preserves identical rows and rejects invalid imports atomically', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const accountId = await f.account();
    await container.subscriptions.startTrial(session.user.id);
    const csv =
      'date,amount,name\n2026-01-01,-12.05,"Shop, A"\n2026-01-01,-12.05,"Shop, A"\n2026-01-02,0.01,Pay';
    const body = { csv, accountId, currency: 'EGP', columns: { date: 0, amount: 1, title: 2 } };
    const stage = (input: typeof body) => f.auth(http.post('/v1/capture/statement')).send(input);
    const result = await stage(body).expect(200);
    expect(result.body.items.map((row: { amount: number }) => row.amount)).toEqual([1205, 1205, 1]);
    expect(result.body.items.map((row: { type: string }) => row.type)).toEqual([
      'EXPENSE',
      'EXPENSE',
      'INCOME',
    ]);
    expect((await stage(body).expect(200)).body.duplicateCount).toBe(3);
    await stage({ ...body, csv: csv + '\n2026-02-31,1,Invalid' }).expect(400);
    expect(await db.captureCandidate.count()).toBe(3);
    expect(await f.balance(accountId)).toBe(0);
  });
});
