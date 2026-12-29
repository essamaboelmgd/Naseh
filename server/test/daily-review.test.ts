import { describe, expect, it } from 'vitest';
import { addLocalDays, dateKey, startOfToday } from '../src/lib/period.js';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

describe('daily review', () => {
  it('counts consecutive Cairo days and completes only once', async () => {
    const { bearer, user } = await signIn();
    const today = startOfToday();
    await db.dailyReview.createMany({
      data: [-1, -2, -4].map((offset) => ({
        userId: user.id,
        day: dateKey(addLocalDays(today, offset)),
      })),
    });
    const get = () => http.get('/v1/daily-review').set('Authorization', bearer);
    const before = await get().expect(200);
    expect(before.body).toMatchObject({ date: dateKey(today), streak: 2, reviewed: false });
    expect(before.body.days).toHaveLength(7);
    expect(before.body.days.map((day: { active: boolean }) => day.active)).toEqual([
      false,
      false,
      true,
      false,
      true,
      true,
      false,
    ]);
    await http
      .post('/v1/daily-review/complete')
      .set('Authorization', bearer)
      .expect(200)
      .then(({ body }) => {
        expect(body).toMatchObject({ streak: 3, reviewed: true });
      });
    await http.post('/v1/daily-review/complete').set('Authorization', bearer).expect(200);
    expect(await db.dailyReview.count({ where: { userId: user.id } })).toBe(4);
  });

  it('shows only the current user’s transactions from today', async () => {
    const first = await signIn();
    const second = await signIn('01100000089');
    const f = finance(http, first.bearer);
    const account = await f.account();
    await f.expense(account, 12500);
    await f.expense(account, 5000, 'food', {
      occurredAt: addLocalDays(startOfToday(), -1).toISOString(),
    });
    const response = await http
      .get('/v1/daily-review')
      .set('Authorization', first.bearer)
      .expect(200);
    expect(response.body.transactions).toHaveLength(1);
    expect(response.body.transactions[0]).toMatchObject({
      type: 'EXPENSE',
      amount: 12500,
      currency: 'EGP',
      toAccountName: null,
      categoryIcon: expect.any(String),
      categoryTone: expect.any(String),
    });
    expect(response.body.streak).toBe(2);
    expect(response.body.days.slice(-2)).toMatchObject([
      { reviewed: false, active: true },
      { reviewed: false, active: true },
    ]);
    expect(response.body.reviewed).toBe(false);
    const other = await http
      .get('/v1/daily-review')
      .set('Authorization', second.bearer)
      .expect(200);
    expect(other.body.transactions).toHaveLength(0);
    await http.get('/v1/daily-review').expect(401);
  });
});
