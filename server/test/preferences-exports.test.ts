import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { finance } from './finance-helpers.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin } = useTestApp();

describe('account preferences and export', () => {
  it('persists validated language and theme preferences', async () => {
    const user = await signIn();
    const updated = await http
      .patch('/v1/me')
      .set('Authorization', user.bearer)
      .send({ locale: 'en', theme: 'dark' })
      .expect(200);
    expect(updated.body.user).toMatchObject({ locale: 'en', theme: 'dark' });
    await http
      .patch('/v1/me')
      .set('Authorization', user.bearer)
      .send({ theme: 'blue' })
      .expect(400);
    const current = await http.get('/v1/me').set('Authorization', user.bearer).expect(200);
    expect(current.body.user).toMatchObject({ locale: 'en', theme: 'dark' });
  });

  it('exports only the owner’s transactions, preserving piastres and escaping spreadsheet formulas', async () => {
    const owner = await signIn();
    const other = await signIn('01012345679');
    const own = finance(http, owner.bearer);
    const foreign = finance(http, other.bearer);
    const account = await own.account({ name: '=1+1' });
    const otherAccount = await foreign.account({ name: 'Private other account' });
    await own.expense(account, 12345, 'food', { note: 'مرحبا "بك"' });
    await foreign.expense(otherAccount, 99999);
    const csv = await http
      .get('/v1/exports/transactions?format=csv')
      .set('Authorization', owner.bearer)
      .expect(200);
    const text = Buffer.from(csv.body.contentBase64 as string, 'base64').toString('utf8');
    expect(text).toContain('"\'=1+1"');
    expect(text).toContain('123.45');
    expect(text).toContain('مرحبا ""بك""');
    expect(text).not.toContain('Private other account');
    const xlsx = await http
      .get('/v1/exports/transactions?format=xlsx')
      .set('Authorization', owner.bearer)
      .expect(200);
    const files = unzipSync(Buffer.from(xlsx.body.contentBase64 as string, 'base64'));
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml'] ?? new Uint8Array());
    expect(sheet).toContain('123.45');
    expect(sheet).toContain('=1+1');
    expect(sheet).not.toContain('<f>');
    expect(sheet).not.toContain('Private other account');
    await http
      .get('/v1/exports/transactions?format=pdf')
      .set('Authorization', owner.bearer)
      .expect(400);
    await http.get('/v1/exports/transactions').expect(401);
  });

  it('deletes only the confirmed account and preserves anonymous audit entries', async () => {
    const owner = await signInAsAdmin();
    const other = await signIn('01012345679');
    const data = finance(http, owner.bearer);
    const account = await data.account();
    await data.expense(account, 1000);
    const person = await data.person();
    await data.debt(person);
    await db.auditLog.create({ data: { actorId: owner.user.id, action: 'test' } });
    await http
      .delete('/v1/me')
      .set('Authorization', owner.bearer)
      .send({ confirmation: 'no' })
      .expect(400);
    await http
      .delete('/v1/me')
      .set('Authorization', owner.bearer)
      .send({ confirmation: 'DELETE' })
      .expect(204);
    await http.get('/v1/me').set('Authorization', owner.bearer).expect(401);
    await http.get('/v1/me').set('Authorization', other.bearer).expect(200);
    expect(await db.auditLog.findFirst({ where: { action: 'test' } })).toMatchObject({
      actorId: null,
    });
    expect(await db.session.count({ where: { userId: owner.user.id } })).toBe(0);
  });

  it('requires a fresh sign-in even after refreshing an old session', async () => {
    const user = await signIn();
    await db.session.updateMany({
      where: { userId: user.user.id },
      data: { authenticatedAt: new Date(Date.now() - 11 * 60_000) },
    });
    const refreshed = await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: user.refreshToken })
      .expect(200);
    const result = await http
      .delete('/v1/me')
      .set('Authorization', `Bearer ${refreshed.body.accessToken as string}`)
      .send({ confirmation: 'DELETE' })
      .expect(403);
    expect(result.body.error.details).toMatchObject({ reason: 'RECENT_SIGN_IN_REQUIRED' });
    expect(await db.user.count({ where: { id: user.user.id } })).toBe(1);
  });
});
