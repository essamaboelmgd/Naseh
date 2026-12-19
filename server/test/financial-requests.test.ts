import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, container, signIn } = useTestApp();

describe('online financial request keys', () => {
  it('rejects a financial write without a replay key', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    await f.auth(http.post('/v1/transactions')).unset('Idempotency-Key').send({}).expect(400);
  });

  it('replays concurrent writes and rejects a different body or path', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const categoryId = await f.categoryId('food');
    const body = { type: 'EXPENSE', accountId, categoryId, amount: 1_000 };
    const key = randomUUID();
    const send = (payload: typeof body) =>
      f.auth(http.post('/v1/transactions')).set('Idempotency-Key', key).send(payload);
    const [first, second] = await Promise.all([send(body).expect(201), send(body).expect(201)]);
    expect(second.body).toEqual(first.body);
    expect(await f.balance(accountId)).toBe(99_000);
    expect(await db.transaction.count({ where: { userId: user.id } })).toBe(1);
    await send({ ...body, amount: 2_000 }).expect(409);
    await f
      .auth(http.post('/v1/transactions/' + (first.body.id as string) + '/refund'))
      .set('Idempotency-Key', key)
      .send({})
      .expect(409);
    expect(await f.balance(accountId)).toBe(99_000);
  });

  it('rolls back failed requests and permits the key to be retried', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const categoryId = await f.categoryId('food');
    const key = randomUUID();
    const send = (amount: number) =>
      f
        .auth(http.post('/v1/transactions'))
        .set('Idempotency-Key', key)
        .send({ type: 'EXPENSE', accountId, categoryId, amount });
    await send(0).expect(400);
    expect(await db.financialRequest.count({ where: { userId: user.id } })).toBe(0);
    await send(500).expect(201);
    expect(await f.balance(accountId)).toBe(99_500);
  });

  it('rolls back a completed nested write if the response fails', async () => {
    const { bearer, user } = await signIn();
    const f = finance(http, bearer);
    const goal = (
      await f.auth(http.post('/v1/goals')).send({ name: 'Trip', targetAmount: 10_000 }).expect(201)
    ).body as { id: string };
    const key = randomUUID();
    const body = { type: 'DEPOSIT' as const, amount: 500 };
    const req = {
      get: () => key,
      method: 'POST',
      baseUrl: '/v1',
      path: '/goals/' + goal.id + '/contributions',
      body,
    } as unknown as Request;
    await expect(
      container.financialRequests.execute(req, user.id, async () => {
        await container.goals.contribute(user.id, goal.id, body);
        throw new Error('simulated failure after write');
      }),
    ).rejects.toThrow('simulated failure');
    expect(await db.goalContribution.count({ where: { goalId: goal.id } })).toBe(0);
    expect(await db.financialRequest.count({ where: { userId: user.id } })).toBe(0);
    await f
      .auth(http.post('/v1/goals/' + goal.id + '/contributions'))
      .set('Idempotency-Key', key)
      .send(body)
      .expect(201);
    expect(await db.goalContribution.count({ where: { goalId: goal.id } })).toBe(1);
  });

  it('replays recurring payments without advancing the next occurrence twice', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const bill = await f
      .auth(http.post('/v1/recurring'))
      .send({
        kind: 'BILL',
        name: 'Internet',
        amount: 1_000,
        frequency: 'MONTHLY',
        nextDueDate: '2027-01-15',
        accountId,
      })
      .expect(201);
    const key = randomUUID();
    const send = () =>
      f
        .auth(http.post('/v1/recurring/' + (bill.body.id as string) + '/pay'))
        .set('Idempotency-Key', key)
        .send({});
    const [a, b] = await Promise.all([send().expect(201), send().expect(201)]);
    expect(a.body).toEqual(b.body);
    expect(await f.balance(accountId)).toBe(99_000);
  });

  it('replays trades, debt payments and split creation', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const holding = await f
      .auth(http.post('/v1/holdings'))
      .send({
        kind: 'GOLD',
        karat: 21,
        quantity: '2',
        totalCost: 1_000,
      })
      .expect(201);
    async function replay(path: string, body: Record<string, unknown>) {
      const key = randomUUID();
      const send = () => f.auth(http.post(path)).set('Idempotency-Key', key).send(body);
      const first = await send().expect(201);
      expect((await send().expect(201)).body).toEqual(first.body);
    }
    await replay('/v1/holdings/' + (holding.body.id as string) + '/buy', {
      quantity: '1',
      totalAmount: 500,
      accountId,
    });
    await replay('/v1/holdings/' + (holding.body.id as string) + '/sell', {
      quantity: '1',
      totalAmount: 600,
      accountId,
    });
    const debt = await f.debt(await f.person(), { amount: 5_000, accountId });
    const before = await f.balance(accountId);
    await replay('/v1/debts/' + debt.id + '/payments', { amount: 1_000, accountId });
    expect(await f.balance(accountId)).toBe(before + 1_000);
    await replay('/v1/splits', {
      title: 'Lunch',
      method: 'EQUAL',
      subtotal: 1_000,
      accountId,
      participants: [
        { key: 'me', name: 'Me', isMe: true },
        { key: 'friend', name: 'Friend' },
      ],
    });
  });

  it('replays refunds and contributions and scopes keys to the user', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const accountId = await f.account({ openingBalance: 100_000 });
    const expense = await f.expense(accountId, 1_000);
    const key = randomUUID();
    const refund = () =>
      f
        .auth(http.post('/v1/transactions/' + expense.id + '/refund'))
        .set('Idempotency-Key', key)
        .send({ amount: 400 });
    const a = await refund().expect(201);
    expect((await refund().expect(201)).body).toEqual(a.body);
    const goal = await f
      .auth(http.post('/v1/goals'))
      .send({ name: 'Trip', targetAmount: 10_000 })
      .expect(201);
    const contributionKey = randomUUID();
    const contribute = () =>
      f
        .auth(http.post('/v1/goals/' + (goal.body.id as string) + '/contributions'))
        .set('Idempotency-Key', contributionKey)
        .send({ amount: 500, type: 'DEPOSIT', accountId });
    const c = await contribute().expect(201);
    expect((await contribute().expect(201)).body).toEqual(c.body);
    const other = finance(http, (await signIn('01022222222')).bearer);
    const otherAccount = await other.account();
    await other
      .auth(http.post('/v1/transactions'))
      .set('Idempotency-Key', key)
      .send({
        type: 'EXPENSE',
        accountId: otherAccount,
        categoryId: await other.categoryId('food'),
        amount: 100,
      })
      .expect(201);
  });
});
