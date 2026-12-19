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
