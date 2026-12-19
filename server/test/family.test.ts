import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, container, signIn } = useTestApp();

describe('family budgets', () => {
  it('requires a family plan for invitations and keeps sharing opt-in', async () => {
    const owner = await signIn();
    const member = await signIn('01100000089');
    const auth = (token: string) => ({
      get: () => http.get('/v1/family').set('Authorization', token),
      post: (path: string) => http.post(path).set('Authorization', token),
      patch: (path: string) => http.patch(path).set('Authorization', token),
      del: (path: string) => http.delete(path).set('Authorization', token),
    });
    const a = auth(owner.bearer);
    const b = auth(member.bearer);
    await a.post('/v1/family').send({ name: 'البيت', budget: 100000, currency: 'EGP' }).expect(201);
    await a.post('/v1/family/invite').expect(402);
    await container.subscriptions.grant(owner.user.id, {
      planCode: 'FAMILY',
      interval: 'MONTH',
      periodEnd: new Date(Date.now() + 30 * 86400000),
    });
    const invite = await a.post('/v1/family/invite').expect(200);
    const joined = await b.post('/v1/family/join').send({ code: invite.body.code }).expect(200);
    expect(joined.body.family.shareSpending).toBe(false);
    await b.patch('/v1/family').send({ budget: 200000 }).expect(403);
    await a.post('/v1/family/join').send({ code: invite.body.code }).expect(409);

    const f = finance(http, member.bearer);
    const cash = await f.account({ openingBalance: 100000 });
    await f.expense(cash, 12500);
    const hidden = await a.get().expect(200);
    expect(hidden.body.family.spent).toBe(0);
    expect(hidden.body.family.recent).toHaveLength(0);
    await b.patch('/v1/family/sharing').send({ shareSpending: true }).expect(200);
    const shared = await a.get().expect(200);
    expect(shared.body.family.spent).toBe(12500);
    expect(shared.body.family.remaining).toBe(87500);
    expect(
      shared.body.family.members.find((entry: { owner: boolean }) => !entry.owner)?.sharePercent,
    ).toBe(100);
    expect(shared.body.family.recent).toHaveLength(1);
    await b.patch('/v1/family/sharing').send({ shareSpending: false }).expect(200);
    expect((await a.get().expect(200)).body.family.recent).toHaveLength(0);
    await b.del('/v1/family').expect(403);
    await b.del('/v1/family/membership').expect(204);
    expect((await b.get().expect(200)).body.family).toBeNull();
  });
});
