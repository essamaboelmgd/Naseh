import { describe, expect, it } from 'vitest';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, container, signIn } = useTestApp({ DEMO_OTP_CODE: '111111' });

describe('family budgets', () => {
  it('keeps demo and regular families separate', async () => {
    const regular = await signIn();
    const demo = await db.user.create({
      data: { phone: '+201099999999', demoExpiresAt: new Date(Date.now() + 60_000) },
    });
    await http.post('/v1/auth/otp/request').send({ phone: demo.phone }).expect(200);
    const login = await http
      .post('/v1/auth/otp/verify')
      .send({ phone: demo.phone, code: '111111' })
      .expect(200);
    const demoBearer = `Bearer ${login.body.accessToken}`;
    const grant = (userId: string) =>
      container.subscriptions.grant(userId, {
        planCode: 'FAMILY',
        interval: 'MONTH',
        periodEnd: new Date(Date.now() + 30 * 86400000),
      });
    const create = (bearer: string) =>
      http
        .post('/v1/family')
        .set('Authorization', bearer)
        .send({ name: 'تجربة', budget: 100000, currency: 'EGP' });
    const invite = (bearer: string) => http.post('/v1/family/invite').set('Authorization', bearer);
    const join = (bearer: string, code: string) =>
      http.post('/v1/family/join').set('Authorization', bearer).send({ code });
    await grant(regular.user.id);
    await grant(demo.id);
    await create(regular.bearer).expect(201);
    const regularInvite = await invite(regular.bearer).expect(200);
    await join(demoBearer, regularInvite.body.code).expect(403);
    await create(demoBearer).expect(201);
    const demoInvite = await invite(demoBearer).expect(200);
    const other = await signIn('01100000089');
    await join(other.bearer, demoInvite.body.code).expect(403);
  });

  it('lets Free users invite family and keeps sharing opt-in', async () => {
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

describe('revoking a family invitation', () => {
  it('stops the old code, is owner-only and can be repeated', async () => {
    const owner = await signIn();
    const guest = await signIn('01100000089');
    const as = (bearer: string) => (request: ReturnType<typeof http.get>) =>
      request.set('Authorization', bearer);
    const a = as(owner.bearer);
    const b = as(guest.bearer);
    await a(http.delete('/v1/family/invite')).expect(403);
    await a(http.post('/v1/family'))
      .send({ name: 'البيت', budget: 100_000, currency: 'EGP' })
      .expect(201);
    const old = await a(http.post('/v1/family/invite')).expect(200);
    const shown = await a(http.get('/v1/family')).expect(200);
    expect(shown.body.family.inviteExpiresAt).toBe(old.body.expiresAt);

    await b(http.delete('/v1/family/invite')).expect(403);
    await a(http.delete('/v1/family/invite')).expect(204);
    await a(http.delete('/v1/family/invite')).expect(204);
    expect((await a(http.get('/v1/family')).expect(200)).body.family.inviteExpiresAt).toBeNull();
    await b(http.post('/v1/family/join')).send({ code: old.body.code }).expect(404);

    const fresh = await a(http.post('/v1/family/invite')).expect(200);
    const joined = await b(http.post('/v1/family/join'))
      .send({ code: fresh.body.code })
      .expect(200);
    expect(joined.body.family.inviteExpiresAt).toBeNull();
    await b(http.delete('/v1/family/invite')).expect(403);
  });
});
