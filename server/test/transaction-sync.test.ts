import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

describe('transaction sync', () => {
  it('creates once across concurrent retries and rejects reused identifiers with different data', async () => {
    const user = await signIn();
    const data = finance(http, user.bearer);
    const accountId = await data.account();
    const categoryId = await data.categoryId('food');
    const body = {
      mutationId: randomUUID(),
      transaction: {
        type: 'EXPENSE',
        accountId,
        categoryId,
        amount: 1250,
        occurredAt: new Date().toISOString(),
      },
    };
    const submit = () =>
      http.post('/v1/sync/transactions').set('Authorization', user.bearer).send(body);
    const [first, second] = await Promise.all([submit().expect(200), submit().expect(200)]);
    expect(first.body.id).toBe(second.body.id);
    expect(await db.transaction.count({ where: { userId: user.user.id } })).toBe(1);
    await http
      .post('/v1/sync/transactions')
      .set('Authorization', user.bearer)
      .send({ ...body, transaction: { ...body.transaction, amount: 1251 } })
      .expect(409);
    await http
      .delete(`/v1/transactions/${first.body.id as string}`)
      .set('Authorization', user.bearer)
      .expect(204);
    await submit().expect(409);
    expect(await db.transaction.count({ where: { userId: user.user.id } })).toBe(0);
  });

  it('rejects another user’s account and requires the original date', async () => {
    const owner = await signIn();
    const other = await signIn('01012345679');
    const data = finance(http, owner.bearer);
    const accountId = await data.account();
    const categoryId = await data.categoryId('food');
    const transaction = {
      type: 'EXPENSE',
      accountId,
      categoryId,
      amount: 100,
      occurredAt: new Date().toISOString(),
    };
    await http
      .post('/v1/sync/transactions')
      .set('Authorization', other.bearer)
      .send({ mutationId: randomUUID(), transaction })
      .expect(404);
    await http
      .post('/v1/sync/transactions')
      .set('Authorization', owner.bearer)
      .send({
        mutationId: randomUUID(),
        transaction: { type: 'EXPENSE', accountId, categoryId, amount: 100 },
      })
      .expect(400);
  });
});
