import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { finance } from './finance-helpers.js';
import { SECRET, useTestApp } from './harness.js';

const { http, db, container, signIn, refreshSession } = useTestApp();

function gate() {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

function expectStale(response: { body: unknown }) {
  expect(response.body).toMatchObject({
    error: { code: 'CONFLICT', details: { reason: 'STALE_CURRENCY' } },
  });
}

describe('currency-sensitive writes', () => {
  it('requires the form revision and rejects malformed values', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const create = () => f.auth(http.post('/v1/goals')).send({ name: 'Trip', targetAmount: 500 });
    const missing = await create().unset('Currency-Revision').expect(409);
    expect(missing.body.error.details.reason).toBe('CURRENCY_REVISION_REQUIRED');
    await create().set('Currency-Revision', '00').expect(400);
    expect(await db.goal.count({ where: { userId: session.user.id } })).toBe(0);
  });

  it('rejects an old form after automatic refresh and after returning to the original currency', async () => {
    const session = await signIn();
    const initial = finance(http, session.bearer);
    const changed = await initial.auth(http.patch('/v1/me')).send({ currency: 'USD' }).expect(200);
    expect(changed.body.user.currencyRevision).toBe(1);
    const usd = await refreshSession(session.refreshToken);
    const usdClient = finance(http, usd.bearer);
    expectStale(
      await usdClient
        .auth(http.post('/v1/goals'))
        .set('Currency-Revision', '0')
        .send({ name: 'Old form', targetAmount: 500 })
        .expect(409),
    );
    const returned = await usdClient
      .auth(http.patch('/v1/me'))
      .send({ currency: 'EGP' })
      .expect(200);
    expect(returned.body.user.currencyRevision).toBe(2);
    const egp = await refreshSession(usd.refreshToken);
    const fresh = finance(http, egp.bearer);
    expectStale(
      await initial
        .auth(http.post('/v1/goals'))
        .send({ name: 'Old token', targetAmount: 500 })
        .expect(409),
    );
    expectStale(
      await fresh
        .auth(http.post('/v1/goals'))
        .set('Currency-Revision', '0')
        .send({ name: 'Old form', targetAmount: 500 })
        .expect(409),
    );
    expectStale(
      await fresh
        .auth(http.patch('/v1/me'))
        .set('Currency-Revision', '0')
        .send({ currency: 'EUR' })
        .expect(409),
    );
    const same = await fresh.auth(http.patch('/v1/me')).send({ currency: 'EGP' }).expect(200);
    expect(same.body.user.currencyRevision).toBe(2);
    await fresh
      .auth(http.post('/v1/goals'))
      .send({ name: 'New form', targetAmount: 500 })
      .expect(201);
  });

  it('rejects stale implicit amounts and profile changes until an explicit refresh', async () => {
    const session = await signIn();
    const old = finance(http, session.bearer);
    await old.auth(http.patch('/v1/me')).send({ currency: 'USD' }).expect(200);
    expectStale(
      await old.auth(http.post('/v1/goals')).send({ name: 'Trip', targetAmount: 500 }).expect(409),
    );
    expectStale(await old.auth(http.patch('/v1/me')).send({ currency: 'EUR' }).expect(409));
    expectStale(
      await old
        .auth(http.post('/v1/me/onboarding'))
        .send({ name: 'User', currency: 'EUR', salaryDay: null })
        .expect(409),
    );
    await old.auth(http.get('/v1/me')).expect(200);
    await old.auth(http.patch('/v1/me')).send({ locale: 'en' }).expect(200);
    expect(await db.goal.count({ where: { userId: session.user.id } })).toBe(0);

    const fresh = finance(http, (await refreshSession(session.refreshToken)).bearer);
    const goal = await fresh
      .auth(http.post('/v1/goals'))
      .send({ name: 'Trip', targetAmount: 500 })
      .expect(201);
    expectStale(
      await old
        .auth(http.patch('/v1/goals/' + (goal.body.id as string)))
        .send({ targetAmount: 700 })
        .expect(409),
    );
    await fresh
      .auth(http.patch('/v1/goals/' + (goal.body.id as string)))
      .send({ targetAmount: 700 })
      .expect(200);
  });

  it('rejects stale keyed retries before replay and does not create sync mutations', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const accountId = await f.account({ openingBalance: 10_000 });
    const body = {
      type: 'EXPENSE',
      accountId,
      categoryId: await f.categoryId('food'),
      amount: 100,
    };
    const key = randomUUID();
    const send = () => f.auth(http.post('/v1/transactions')).set('Idempotency-Key', key).send(body);
    await send().expect(201);
    await f.auth(http.patch('/v1/me')).send({ currency: 'USD' }).expect(200);
    expectStale(await send().expect(409));
    expectStale(
      await f
        .auth(http.post('/v1/sync/transactions'))
        .send({
          mutationId: randomUUID(),
          transaction: { ...body, occurredAt: new Date().toISOString() },
        })
        .expect(409),
    );
    expect(await db.transaction.count({ where: { userId: session.user.id } })).toBe(1);
    expect(await db.syncMutation.count({ where: { userId: session.user.id } })).toBe(0);
    expect(await f.balance(accountId)).toBe(9_900);
  });

  it('allows legacy tokens to read and refresh but rejects their financial writes', async () => {
    const session = await signIn();
    const legacy = await new SignJWT({ role: 'USER' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(session.user.id)
      .setIssuer('naseh')
      .setAudience('naseh-api')
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(SECRET));
    const f = finance(http, 'Bearer ' + legacy);
    await f.auth(http.get('/v1/me')).expect(200);
    expectStale(
      await f.auth(http.post('/v1/budgets')).send({ name: 'Food', amount: 500 }).expect(409),
    );
    const fresh = finance(http, (await refreshSession(session.refreshToken)).bearer);
    await fresh.auth(http.post('/v1/goals')).send({ name: 'Trip', targetAmount: 500 }).expect(201);
  });

  it('serializes a profile change with a concurrent financial write', async () => {
    const session = await signIn();
    const f = finance(http, session.bearer);
    const entered = gate();
    const release = gate();
    const update = container.users.updateProfile;
    const spy = vi
      .spyOn(container.users, 'updateProfile')
      .mockImplementationOnce(async (...args) => {
        entered.open();
        await release.promise;
        return update(...args);
      });
    const profile = f
      .auth(http.patch('/v1/me'))
      .send({ currency: 'USD' })
      .expect(200)
      .then((r) => r);
    await entered.promise;
    const goal = f
      .auth(http.post('/v1/goals'))
      .send({ name: 'Trip', targetAmount: 500 })
      .expect(409)
      .then((r) => r);
    try {
      // Wait until PostgreSQL confirms the second request is waiting for the user lock.
      const deadline = Date.now() + 5_000;
      for (;;) {
        const [row = { waiting: false }] = await db.$queryRaw<{ waiting: boolean }[]>`
          SELECT EXISTS (
            SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'
              AND query LIKE '%"User"%FOR NO KEY UPDATE%'
          ) AS waiting`;
        if (row.waiting) break;
        if (Date.now() > deadline)
          throw new Error('Financial write did not wait for the user lock');
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    } finally {
      release.open();
      spy.mockRestore();
    }
    await profile;
    expectStale(await goal);
    expect(await db.goal.count({ where: { userId: session.user.id } })).toBe(0);
  });
});
