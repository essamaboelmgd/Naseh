import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn } = useTestApp();

describe('notifications', () => {
  it('creates budget alerts once and preserves read state', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const account = await f.account({ openingBalance: 100000 });
    await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'الأكل',
        amount: 10000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);
    await f.expense(account, 9000);
    const list = () => http.get('/v1/notifications').set('Authorization', bearer);
    const first = await list().expect(200);
    expect(first.body).toMatchObject({ unreadCount: 1 });
    expect(first.body.items[0]).toMatchObject({ kind: 'BUDGET', read: false });
    const id = first.body.items[0].id as string;
    await http.patch(`/v1/notifications/${id}/read`).set('Authorization', bearer).expect(200);
    const again = await list().expect(200);
    expect(again.body.unreadCount).toBe(0);
    expect(again.body.items).toHaveLength(1);
    expect(again.body.items[0].read).toBe(true);
  });

  it('isolates reads and marks all notifications read', async () => {
    const first = await signIn();
    const second = await signIn('01100000089');
    const row = await db.notification.create({
      data: {
        userId: first.user.id,
        sourceKey: 'test',
        kind: 'GENERAL',
        title: 'تنبيه',
        body: 'رسالة',
      },
    });
    await http
      .patch(`/v1/notifications/${row.id}/read`)
      .set('Authorization', second.bearer)
      .expect(404);
    await http.post('/v1/notifications/read-all').set('Authorization', second.bearer).expect(200);
    expect((await db.notification.findUniqueOrThrow({ where: { id: row.id } })).readAt).toBeNull();
    await http.post('/v1/notifications/read-all').set('Authorization', first.bearer).expect(200);
    expect(
      (await db.notification.findUniqueOrThrow({ where: { id: row.id } })).readAt,
    ).not.toBeNull();
    await http.get('/v1/notifications').expect(401);
  });
});

describe('deleting notifications', () => {
  const seed = (userId: string, sourceKey: string, readAt: Date | null = null) =>
    db.notification.create({
      data: { userId, sourceKey, kind: 'GENERAL', title: 'تنبيه', body: 'رسالة', readAt },
    });

  it('deletes one for good, even when its cause is still there', async () => {
    const { bearer } = await signIn();
    const f = finance(http, bearer);
    const account = await f.account({ openingBalance: 100_000 });
    await f
      .auth(http.post('/v1/budgets'))
      .send({
        name: 'الأكل',
        amount: 10_000,
        period: 'MONTHLY',
        categoryIds: [await f.categoryId('food')],
      })
      .expect(201);
    await f.expense(account, 9_000);
    const list = () => f.auth(http.get('/v1/notifications')).expect(200);
    const id = (await list()).body.items[0].id as string;
    const results = await Promise.all([
      f.auth(http.delete(`/v1/notifications/${id}`)),
      f.auth(http.delete(`/v1/notifications/${id}`)),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([204, 404]);
    expect((await list()).body).toEqual({ items: [], unreadCount: 0 });
    await f.auth(http.patch(`/v1/notifications/${id}/read`)).expect(404);
  });

  it('deletes only the owner’s read ones in bulk', async () => {
    const mine = await signIn();
    const theirs = await signIn('01100000089');
    const read = await seed(mine.user.id, 'read', new Date());
    const unread = await seed(mine.user.id, 'unread');
    const foreign = await seed(theirs.user.id, 'read', new Date());
    await http
      .delete(`/v1/notifications/${foreign.id}`)
      .set('Authorization', mine.bearer)
      .expect(404);
    const { body } = await http
      .delete('/v1/notifications')
      .set('Authorization', mine.bearer)
      .expect(200);
    expect(body).toEqual({ count: 1, unreadCount: 1 });
    const left = await db.notification.findMany({ where: { dismissedAt: null } });
    expect(left.map((row) => row.id).sort()).toEqual([unread.id, foreign.id].sort());
    expect(left.map((row) => row.id)).not.toContain(read.id);
    await http.delete('/v1/notifications').expect(401);
  });
});
