import { describe, expect, it, vi } from 'vitest';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();

const later = async <T>(seconds: number, run: () => Promise<T>) => {
  vi.useFakeTimers({ now: Date.now() + seconds * 1000, toFake: ['Date'] });
  try {
    return await run();
  } finally {
    vi.useRealTimers();
  }
};

describe('admin access', () => {
  it('is closed to regular users', async () => {
    const { bearer } = await signIn();
    const response = await http.get('/v1/admin/overview').set('Authorization', bearer).expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
});

describe('admin console', () => {
  it('shows overview numbers', async () => {
    await signIn('01011111111');
    await signIn('01022222222');
    const admin = await signInAsAdmin();

    const response = await http
      .get('/v1/admin/overview')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body.totals).toMatchObject({ users: 2, newLast7Days: 2, suspended: 0 });
    expect(response.body.plans).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'FREE', count: 2 }),
        expect.objectContaining({ code: 'PREMIUM', count: 0 }),
        expect.objectContaining({ code: 'FAMILY', count: 0 }),
      ]),
    );
    expect(response.body.signupsByDay).toHaveLength(30);
    expect(response.body.signupsByDay.at(-1).count).toBe(2);
  });

  it('searches users and filters by plan', async () => {
    const mona = await signIn('01011111111');
    await db.user.update({ where: { id: mona.user.id }, data: { name: 'Mona' } });
    await signIn('01022222222');
    const admin = await signInAsAdmin();

    const byName = await http
      .get('/v1/admin/users?search=mon')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(byName.body.items).toHaveLength(1);
    expect(byName.body.items[0]).toMatchObject({ name: 'Mona', planCode: 'FREE' });

    await http
      .post(`/v1/admin/users/${mona.user.id}/subscription`)
      .set('Authorization', admin.bearer)
      .send({ planCode: 'PREMIUM', interval: 'YEAR', days: 365 })
      .expect(200);

    const premium = await http
      .get('/v1/admin/users?plan=PREMIUM')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(premium.body.meta.total).toBe(1);
    const free = await http
      .get('/v1/admin/users?plan=FREE')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(free.body.meta.total).toBe(2);
  });

  it('grants a plan, records it, and the user sees it', async () => {
    const user = await signIn();
    const admin = await signInAsAdmin();

    const detail = await http
      .post(`/v1/admin/users/${user.user.id}/subscription`)
      .set('Authorization', admin.bearer)
      .send({ planCode: 'FAMILY', days: 30 })
      .expect(200);
    expect(detail.body.subscription).toMatchObject({
      planCode: 'FAMILY',
      status: 'ACTIVE',
      source: 'ADMIN',
    });
    expect(detail.body.audit[0]).toMatchObject({ action: 'subscription.grant' });

    const me = await http.get('/v1/me').set('Authorization', user.bearer).expect(200);
    expect(me.body.subscription.limits.familyMembers).toBeNull();

    const back = await http
      .post(`/v1/admin/users/${user.user.id}/subscription`)
      .set('Authorization', admin.bearer)
      .send({ planCode: 'FREE' })
      .expect(200);
    expect(back.body.subscription.planCode).toBe('FREE');
  });

  it('suspends a user, signs them out, and reactivates them', async () => {
    const user = await signIn();
    const admin = await signInAsAdmin();

    await http
      .patch(`/v1/admin/users/${user.user.id}`)
      .set('Authorization', admin.bearer)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    const blocked = await http.get('/v1/me').set('Authorization', user.bearer).expect(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_SUSPENDED');
    const refused = await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(403);
    expect(refused.body.error.code).toBe('ACCOUNT_SUSPENDED');

    await later(61, async () => {
      await http.post('/v1/auth/otp/request').send({ phone: '01012345678' }).expect(200);
    });

    await http
      .patch(`/v1/admin/users/${user.user.id}`)
      .set('Authorization', admin.bearer)
      .send({ status: 'ACTIVE' })
      .expect(200);
    await http.get('/v1/me').set('Authorization', user.bearer).expect(200);
    await http.post('/v1/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
  });

  it('does not let an admin change their own role or status', async () => {
    const admin = await signInAsAdmin();
    await http
      .patch(`/v1/admin/users/${admin.user.id}`)
      .set('Authorization', admin.bearer)
      .send({ role: 'USER' })
      .expect(403);
  });

  it('edits plan prices and keeps an audit trail', async () => {
    const admin = await signInAsAdmin();
    const response = await http
      .patch('/v1/admin/plans/PREMIUM')
      .set('Authorization', admin.bearer)
      .send({ yearlyPrice: 49900 })
      .expect(200);
    expect(response.body.plans[1].yearlyPrice).toBe(49900);

    const audit = await http.get('/v1/admin/audit').set('Authorization', admin.bearer).expect(200);
    expect(audit.body.items[0]).toMatchObject({ action: 'plan.update' });
    await db.plan.update({ where: { code: 'PREMIUM' }, data: { yearlyPrice: 59900 } });
  });

  it('returns 404 for unknown users', async () => {
    const admin = await signInAsAdmin();
    await http
      .get('/v1/admin/users/00000000-0000-4000-8000-000000000000')
      .set('Authorization', admin.bearer)
      .expect(404);
  });
});

describe('finance activity', () => {
  it('counts accounts, transactions, budgets and recurring payments in the overview and per user', async () => {
    const admin = await signInAsAdmin();
    const member = await signIn('01044444444');
    const cash = await http
      .post('/v1/accounts')
      .set('Authorization', member.bearer)
      .send({ name: 'كاش', kind: 'CASH' })
      .expect(201);
    const categories = await http.get('/v1/categories').set('Authorization', member.bearer);
    const food = categories.body.categories.find((c: { key: string }) => c.key === 'food');
    await http
      .post('/v1/transactions')
      .set('Authorization', member.bearer)
      .send({ type: 'EXPENSE', accountId: cash.body.id, amount: 1_000, categoryId: food.id })
      .expect(201);
    await http
      .post('/v1/budgets')
      .set('Authorization', member.bearer)
      .send({ name: 'أكل', amount: 100_000, period: 'MONTHLY', categoryIds: [food.id] })
      .expect(201);
    await http
      .post('/v1/recurring')
      .set('Authorization', member.bearer)
      .send({
        kind: 'BILL',
        name: 'نت',
        amount: 40_000,
        frequency: 'MONTHLY',
        nextDueDate: '2027-01-05',
      })
      .expect(201);
    const friend = await http
      .post('/v1/people')
      .set('Authorization', member.bearer)
      .send({ name: 'أحمد' })
      .expect(201);
    await http
      .post('/v1/debts')
      .set('Authorization', member.bearer)
      .send({ personId: friend.body.id, direction: 'LENT', amount: 5_000, title: 'سلفة' })
      .expect(201);
    await http
      .post('/v1/splits')
      .set('Authorization', member.bearer)
      .send({
        title: 'عشاء',
        method: 'EQUAL',
        subtotal: 30_000,
        participants: [
          { key: 'me', name: 'أنا', isMe: true },
          { key: 'a', name: 'أحمد' },
        ],
      })
      .expect(201);

    const overview = await http.get('/v1/admin/overview').set('Authorization', admin.bearer);
    expect(overview.body.totals).toMatchObject({
      transactions: 1,
      transactionsLast7Days: 1,
      budgets: 1,
      recurring: 1,
      debts: 2,
      splits: 1,
    });

    const detail = await http
      .get(`/v1/admin/users/${member.user.id}`)
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(detail.body.finance).toMatchObject({
      accounts: 1,
      transactions: 1,
      budgets: 1,
      recurring: 1,
      debts: 2,
      people: 2,
    });
  });
});
