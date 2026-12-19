import { describe, expect, it, onTestFinished } from 'vitest';
import { dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

async function setup() {
  const { bearer, user } = await signIn();
  const f = finance(http, bearer);
  const cash = await f.account({ openingBalance: 1_000_000 });
  return { f, cash, userId: user.id };
}

type Finance = ReturnType<typeof finance>;

it('rejects a goal contribution linked to an account in another currency', async () => {
  const { f } = await setup();
  const usd = await f.account({ name: 'USD', currency: 'USD' });
  const goal = await f
    .auth(http.post('/v1/goals'))
    .send({ name: 'Trip', targetAmount: 10_000 })
    .expect(201);
  await f
    .auth(http.post('/v1/goals/' + (goal.body.id as string) + '/contributions'))
    .send({ type: 'DEPOSIT', amount: 500, accountId: usd })
    .expect(400);
});

function bill(f: Finance, accountId: string) {
  return f.auth(http.post('/v1/recurring')).send({
    kind: 'BILL',
    name: 'Rent',
    amount: 40_000,
    frequency: 'MONTHLY',
    nextDueDate: dateKey(startOfToday()),
    accountId,
  });
}

function action(f: Finance, id: string, name: string) {
  return f.auth(http.post('/v1/recurring/' + id + '/' + name)).send({});
}

async function safe(f: Finance) {
  return (await f.auth(http.get('/v1/safe-to-spend')).expect(200)).body as {
    inputs: {
      pool: number;
      goalContributions: number;
      obligationsTotal: number;
      obligationsUnpaid: number;
    };
  };
}

describe('financial review recurring and plan regressions', () => {
  it('replays a keyed payment and undo without moving money twice', async () => {
    const { f, cash, userId } = await setup();
    const id = (await bill(f, cash).expect(201)).body.id as string;
    const keyed = (name: string, key: string) => action(f, id, name).set('Idempotency-Key', key);
    const payments = await Promise.all([
      keyed('pay', 'recurring-payment-key').expect(201),
      keyed('pay', 'recurring-payment-key').expect(201),
    ]);
    const paymentIds = payments.map(
      (payment) => (payment.body as { transaction: { id: string } }).transaction.id,
    );
    expect(paymentIds[0]).toBe(paymentIds[1]);
    expect(await f.balance(cash)).toBe(960_000);
    const undos = await Promise.all([
      keyed('undo', 'recurring-undo-key').expect(200),
      keyed('undo', 'recurring-undo-key').expect(200),
    ]);
    expect(undos[0].body).toEqual(undos[1].body);
    expect(await f.balance(cash)).toBe(1_000_000);
    expect(await db.transaction.count({ where: { userId, type: 'EXPENSE' } })).toBe(0);
  });

  it('rolls back the ledger if occurrence creation conflicts', async () => {
    const { f, cash, userId } = await setup();
    const id = (await bill(f, cash).expect(201)).body.id as string;
    const paid = await action(f, id, 'pay').expect(201);
    await f
      .auth(http.patch('/v1/recurring/' + id))
      .send({ nextDueDate: paid.body.occurrence.dueDate })
      .expect(200);
    await action(f, id, 'pay').expect(409);
    expect(await f.balance(cash)).toBe(960_000);
    expect(await db.transaction.count({ where: { userId, type: 'EXPENSE' } })).toBe(1);
    expect(await db.recurringOccurrence.count({ where: { recurringId: id } })).toBe(1);
  });

  it('serializes competing payments and undo without orphaning the ledger', async () => {
    const { f, cash, userId } = await setup();
    const id = (await bill(f, cash).expect(201)).body.id as string;
    await action(f, id, 'pay').expect(201);
    const results = await Promise.all([action(f, id, 'undo'), action(f, id, 'pay')]);
    expect(results.every((r) => [200, 201, 409].includes(r.status))).toBe(true);
    const occurrences = await db.recurringOccurrence.findMany({ where: { recurringId: id } });
    const expenses = await db.transaction.findMany({ where: { userId, type: 'EXPENSE' } });
    expect(expenses).toHaveLength(occurrences.length);
    expect(new Set(occurrences.map((o) => o.transactionId))).toEqual(
      new Set(expenses.map((t) => t.id)),
    );
    expect(await f.balance(cash)).toBe(1_000_000 - expenses.length * 40_000);
  });

  it('preserves a refund when it races with undo', async () => {
    const { f, cash, userId } = await setup();
    const id = (await bill(f, cash).expect(201)).body.id as string;
    const paid = await action(f, id, 'pay').expect(201);
    const transactionId = paid.body.transaction.id as string;
    const [undo, refund] = await Promise.all([
      action(f, id, 'undo'),
      f.auth(http.post('/v1/transactions/' + transactionId + '/refund')).send({ amount: 10_000 }),
    ]);
    expect([
      [200, 404],
      [409, 201],
    ]).toContainEqual([undo.status, refund.status]);
    const count = await db.transaction.count({ where: { userId } });
    expect(count).toBe(refund.status === 201 ? 2 : 0);
    expect(await f.balance(cash)).toBe(refund.status === 201 ? 970_000 : 1_000_000);
  });

  it('keeps a refunded payment and rejects destructive undo and currency changes', async () => {
    const { f, cash } = await setup();
    const id = (await bill(f, cash).expect(201)).body.id as string;
    const paid = await action(f, id, 'pay').expect(201);
    const transactionId = paid.body.transaction.id as string;
    await f
      .auth(http.post('/v1/transactions/' + transactionId + '/refund'))
      .send({ amount: 10_000 })
      .expect(201);
    await action(f, id, 'undo').expect(409);
    await f
      .auth(http.patch('/v1/recurring/' + id))
      .send({ currency: 'USD', accountId: null })
      .expect(400);
    expect(await f.balance(cash)).toBe(970_000);
  });

  it('restores the pool for recurring refunds without changing unpaid obligations', async () => {
    const { f, cash } = await setup();
    await f.auth(http.patch('/v1/plan')).send({ expectedIncome: 500_000 }).expect(200);
    const id = (await bill(f, cash).expect(201)).body.id as string;
    const paid = await action(f, id, 'pay').expect(201);
    const before = await safe(f);
    const transactionId = (paid.body as { transaction: { id: string } }).transaction.id;
    await f
      .auth(http.post('/v1/transactions/' + transactionId + '/refund'))
      .send({ amount: 15_000 })
      .expect(201);
    const after = await safe(f);
    expect(after.inputs.pool).toBe(before.inputs.pool + 15_000);
    expect(after.inputs.obligationsTotal).toBe(before.inputs.obligationsTotal - 15_000);
    expect(after.inputs.obligationsUnpaid).toBe(before.inputs.obligationsUnpaid);
  });

  it('keeps this period’s goal allocation after completion and and withdrawal', async () => {
    const { f } = await setup();
    await f.auth(http.patch('/v1/plan')).send({ expectedIncome: 500_000 }).expect(200);
    const goal = (
      await f
        .auth(http.post('/v1/goals'))
        .send({
          name: 'Save',
          targetAmount: 100_000,
          monthlyContribution: 100_000,
        })
        .expect(201)
    ).body.id as string;
    const before = await safe(f);
    await f
      .auth(http.post('/v1/goals/' + goal + '/contributions'))
      .send({ type: 'DEPOSIT', amount: 100_000 })
      .expect(201);
    const completed = await safe(f);
    expect(completed.inputs.goalContributions).toBe(100_000);
    expect(completed.inputs.pool).toBe(before.inputs.pool);
    await f
      .auth(http.post('/v1/goals/' + goal + '/contributions'))
      .send({ type: 'WITHDRAWAL', amount: 50_000 })
      .expect(201);
    expect((await safe(f)).inputs.goalContributions).toBe(100_000);
  });
});

describe('concurrent plan quotas', () => {
  it.each(['accounts', 'budgets', 'goals'] as const)(
    'serializes creates and restores for %s',
    async (resource) => {
      const { f } = await setup();
      const plan = await db.plan.findUniqueOrThrow({ where: { code: 'FREE' } });
      const limits = plan.limits as Record<string, number | null>;
      if (resource === 'accounts') {
        await db.plan.update({
          where: { code: 'FREE' },
          data: { limits: { ...limits, accounts: 3 } },
        });
        onTestFinished(async () => {
          await db.plan.update({ where: { code: 'FREE' }, data: { limits } });
        });
      }
      const limit = resource === 'accounts' ? 3 : (limits[resource] as number);
      const categoryIds = [await f.categoryId('food')];
      const create = (index: number) =>
        f.auth(http.post('/v1/' + resource)).send(
          resource === 'accounts'
            ? { name: 'Account ' + String(index), kind: 'CASH' }
            : resource === 'budgets'
              ? {
                  name: 'Budget ' + String(index),
                  amount: 100_000,
                  period: 'MONTHLY',
                  categoryIds,
                }
              : {
                  name: 'Goal ' + String(index),
                  targetAmount: 100_000,
                  monthlyContribution: 10_000,
                },
        );
      const patch = (id: string, archived: boolean) =>
        f.auth(http.patch('/v1/' + resource + '/' + id)).send({ archived });
      const ids: string[] = [];
      // The setup account also consumes an account slot.
      const existing = resource === 'accounts' ? 1 : 0;
      for (let i = existing; i < limit - 1; i++)
        ids.push((await create(i).expect(201)).body.id as string);
      const created = await Promise.all([create(100), create(101)]);
      expect(created.map((r) => r.status).sort()).toEqual([201, 402]);
      const winner = created.find((r) => r.status === 201);
      if (!winner) throw new Error('No create succeeded');
      ids.push(winner.body.id as string);
      if (ids.length < 2) throw new Error('Free quota needs two test records');
      await patch(ids[0]!, true).expect(200);
      await patch(ids[1]!, true).expect(200);
      await create(102).expect(201);
      const restores = await Promise.all([patch(ids[0]!, false), patch(ids[1]!, false)]);
      expect(restores.map((r) => r.status).sort()).toEqual([200, 402]);
    },
  );
});
