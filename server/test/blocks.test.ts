import express from 'express';
import supertest from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { hashPassword } from '../src/modules/auth/credentials.js';
import { AppError } from '../src/lib/errors.js';
import { errorHandler } from '../src/lib/http/error-handler.js';
import { mountEndpoints } from '../src/lib/http/mount.js';
import { createAuthGuards } from '../src/middleware/authenticate.js';
import { createBlockGuard } from '../src/middleware/block-guard.js';
import { blocksEndpoints } from '../src/modules/blocks/blocks.routes.js';
import { createBlocksService } from '../src/modules/blocks/blocks.service.js';
import type { Database } from '../src/lib/prisma.js';
import { useTestApp } from './harness.js';

const { http, db, signIn, signInAsAdmin, container, google, sms } = useTestApp();
const blocks = createBlocksService({ db });
const adminApi = express();
adminApi.set('trust proxy', 1);
adminApi.use(express.json());
adminApi.use(
  '/v1/admin',
  mountEndpoints(new OpenAPIRegistry(), '/v1/admin', blocksEndpoints(blocks), {
    ...createAuthGuards(db, container.tokens),
    financialRequests: container.financialRequests,
    currencyWrite: container.currencyWrite,
  }),
);
adminApi.use(errorHandler(container.logger));
const adminHttp = supertest(adminApi);

function guardedApp() {
  const logger = { warn: vi.fn() };
  const app = express();
  app.set('trust proxy', 1);
  app.use(createBlockGuard({ db, logger }));
  app.use(express.json());
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/probe', (req, res) => res.json({ address: req.ip }));
  app.post('/probe', (_req, res) => res.json({ status: 'ok' }));
  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (error instanceof AppError) return res.status(error.status).json({ code: error.code });
      return res.status(500).end();
    },
  );
  return { http: supertest(app), logger };
}

describe('admin block service', () => {
  it('exposes the admin list, create, remove and user block routes', async () => {
    const admin = await signInAsAdmin();
    const target = await signIn('01112345678');
    const created = await adminHttp
      .post('/v1/admin/blocks')
      .set('Authorization', admin.bearer)
      .send({ kind: 'EMAIL', value: 'route@example.com', reason: 'route test' })
      .expect(201);
    expect(created.body).toMatchObject({
      entry: { kind: 'EMAIL', value: 'route@example.com', reason: 'route test' },
      suspendedUser: null,
    });
    const listed = await adminHttp
      .get('/v1/admin/blocks?kind=EMAIL&search=route')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(listed.body).toMatchObject({
      meta: { total: 1 },
      items: [{ value: 'route@example.com' }],
    });
    const blockedUser = await adminHttp
      .post(`/v1/admin/users/${target.user.id}/block`)
      .set('Authorization', admin.bearer)
      .send({ reason: 'route user block', includeIp: false })
      .expect(201);
    expect(blockedUser.body.suspendedUser).toMatchObject({
      id: target.user.id,
      status: 'SUSPENDED',
    });
    const removed = await adminHttp
      .delete(`/v1/admin/blocks/${created.body.entry.id}`)
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(removed.body.accountStillSuspended).toBe(false);
  });

  it('normalizes identities, suspends a matching user, revokes sessions and audits atomically', async () => {
    const admin = await signInAsAdmin();
    await db.user.update({ where: { id: admin.user.id }, data: { name: 'Block Admin' } });
    const target = await signIn('01112345678');
    await db.user.update({ where: { id: target.user.id }, data: { email: 'target@example.com' } });

    const result = await blocks.create(admin.user.id, '8.8.8.8', {
      kind: 'EMAIL',
      value: '  TARGET@Example.com ',
      reason: 'abuse report',
    });

    expect(result.entry).toMatchObject({
      kind: 'EMAIL',
      value: 'target@example.com',
      reason: 'abuse report',
    });
    expect(result.suspendedUser).toMatchObject({ id: target.user.id, status: 'SUSPENDED' });
    expect(await db.user.findUniqueOrThrow({ where: { id: target.user.id } })).toMatchObject({
      status: 'SUSPENDED',
    });
    const sessions = await db.session.findMany({ where: { userId: target.user.id } });
    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions.every(({ revokedAt }) => revokedAt !== null)).toBe(true);
    expect(
      await db.auditLog.count({ where: { action: 'block.create', targetUserId: target.user.id } }),
    ).toBe(1);

    const listed = await blocks.list({ page: 1, pageSize: 10, kind: 'EMAIL', search: 'abuse' });
    expect(listed).toMatchObject({ meta: { total: 1 }, items: [{ creatorName: 'Block Admin' }] });
  });

  it('blocks a user’s phone, email and last public address, with a seven day IP default', async () => {
    const admin = await signInAsAdmin();
    const target = await signIn('01112345678');
    await db.session.updateMany({ where: { userId: target.user.id }, data: { ip: '8.8.8.8' } });

    const result = await blocks.blockUser(admin.user.id, target.user.id, '9.9.9.9', {
      reason: 'owner request',
      includeIp: true,
    });

    expect(result.entries.map(({ kind, value }) => [kind, value])).toEqual([
      ['PHONE', '+201112345678'],
      ['IP', '8.8.8.8'],
    ]);
    const ipEntry = await db.blockEntry.findUniqueOrThrow({
      where: { kind_value: { kind: 'IP', value: '8.8.8.8' } },
    });
    expect(ipEntry.expiresAt?.getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60_000);
    expect(ipEntry.expiresAt?.getTime()).toBeLessThanOrEqual(Date.now() + 7 * 24 * 60 * 60_000);
    expect(result.suspendedUser).toMatchObject({ id: target.user.id, status: 'SUSPENDED' });
  });

  it('refuses private, loopback, own and admin addresses', async () => {
    const admin = await signInAsAdmin();
    await db.user.update({
      where: { id: admin.user.id },
      data: { email: 'owner-admin@example.com' },
    });
    for (const value of [
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '192.168.1.2',
      '169.254.1.2',
      '::1',
      'fc00::1',
      'fe80::1',
    ]) {
      await expect(
        blocks.create(admin.user.id, '8.8.8.8', { kind: 'IP', value, reason: 'test' }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
    await expect(
      blocks.create(admin.user.id, '8.8.8.8', { kind: 'IP', value: '8.8.8.8', reason: 'test' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      blocks.create(admin.user.id, '8.8.8.8', {
        kind: 'PHONE',
        value: '01099999999',
        reason: 'test',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      blocks.create(admin.user.id, '8.8.8.8', {
        kind: 'EMAIL',
        value: 'owner-admin@example.com',
        reason: 'test',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const otherAdmin = await signIn('01199999999');
    await db.user.update({
      where: { id: otherAdmin.user.id },
      data: { role: 'ADMIN', email: 'second-admin@example.com' },
    });
    await expect(
      blocks.create(admin.user.id, '8.8.8.8', {
        kind: 'PHONE',
        value: '01199999999',
        reason: 'test',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      blocks.create(admin.user.id, '8.8.8.8', {
        kind: 'EMAIL',
        value: 'second-admin@example.com',
        reason: 'test',
      }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('lets a person back in when a block with an end date is over', async () => {
    const admin = await signInAsAdmin('01088888881');
    const user = await signIn('01022222227');
    const blocked = await http
      .post('/v1/admin/blocks')
      .set('Authorization', admin.bearer)
      .send({
        kind: 'PHONE',
        value: '01022222227',
        reason: 'حظر يوم',
        expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(201);
    expect(blocked.body.suspendedUser).toBeNull();
    const refresh = { refreshToken: user.refreshToken };
    const refused = await http.post('/v1/auth/refresh').send(refresh).expect(403);
    expect(refused.body.error.code).toBe('BLOCKED');

    await db.blockEntry.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await db.otpChallenge.deleteMany();
    await expect(signIn('01022222227')).resolves.toMatchObject({ user: { id: user.user.id } });
  });

  it('keeps an account suspended after removing its phone block', async () => {
    const admin = await signInAsAdmin();
    const target = await signIn('01112345678');
    const created = await blocks.create(admin.user.id, '8.8.8.8', {
      kind: 'PHONE',
      value: '01112345678',
      reason: 'test',
    });

    await expect(blocks.remove(admin.user.id, created.entry.id)).resolves.toEqual({
      accountStillSuspended: true,
    });
    expect(await db.user.findUniqueOrThrow({ where: { id: target.user.id } })).toMatchObject({
      status: 'SUSPENDED',
    });
  });

  it('normalizes mapped IPv4, honors expiry, and refreshes the in-memory IP cache on change', async () => {
    const admin = await signInAsAdmin();
    const { http } = guardedApp();
    const address = '8.8.8.8';
    await http.get('/probe').set('X-Forwarded-For', address).expect(200);

    const created = await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'IP',
      value: `::ffff:${address}`,
      reason: 'test',
    });
    expect(created.entry.value).toBe(address);
    await http.get('/probe').set('X-Forwarded-For', `::ffff:${address}`).expect(403);
    const blockedBeforeBodyParsing = await http
      .post('/probe')
      .set('X-Forwarded-For', address)
      .type('application/json')
      .send('{')
      .expect(403);
    expect(blockedBeforeBodyParsing.body.code).toBe('BLOCKED');
    await blocks.remove(admin.user.id, created.entry.id);
    await http.get('/probe').set('X-Forwarded-For', address).expect(200);

    const expired = await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'IP',
      value: '1.1.1.1',
      reason: 'expired',
      expiresAt: new Date(Date.now() - 1_000).toISOString(),
    });
    await http.get('/probe').set('X-Forwarded-For', '1.1.1.1').expect(200);
    expect(expired.entry.expiresAt).not.toBeNull();
    await http.get('/health').set('X-Forwarded-For', address).expect(200);
  });

  it('fails open and warns when the IP block cache cannot load', async () => {
    const logger = { warn: vi.fn() };
    const failingDb = {
      blockEntry: { findMany: () => Promise.reject(new Error('database unavailable')) },
    };
    const app = express();
    app.set('trust proxy', 1);
    app.use(createBlockGuard({ db: failingDb as unknown as Database, logger }));
    app.get('/probe', (_req, res) => res.json({ status: 'ok' }));

    await supertest(app).get('/probe').set('X-Forwarded-For', '8.8.8.8').expect(200);
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('handles simultaneous duplicate blocks as one block entry', async () => {
    const admin = await signInAsAdmin();
    const results = await Promise.all(
      ['first', 'second'].map((reason) =>
        blocks.create(admin.user.id, '9.9.9.9', {
          kind: 'EMAIL',
          value: 'race@example.com',
          reason,
        }),
      ),
    );

    expect(results).toHaveLength(2);
    expect(await db.blockEntry.count({ where: { kind: 'EMAIL', value: 'race@example.com' } })).toBe(
      1,
    );
  });

  it('refuses a blocked phone and email at waitlist join', async () => {
    const admin = await signInAsAdmin();
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'PHONE',
      value: '01012345678',
      reason: 'test',
    });
    await expect(
      container.waitlist.join({
        name: 'Test Person',
        phone: '01012345678',
        email: 'person@example.com',
        governorate: 'cairo',
        source: 'web',
        utmSource: undefined,
        utmMedium: undefined,
        utmCampaign: undefined,
        utmContent: undefined,
      }),
    ).rejects.toMatchObject({ code: 'BLOCKED' });
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'EMAIL',
      value: 'blocked@example.com',
      reason: 'test',
    });
    await expect(
      container.waitlist.join({
        name: 'Test Person',
        phone: '01112345678',
        email: 'blocked@example.com',
        governorate: 'cairo',
        source: 'web',
        utmSource: undefined,
        utmMedium: undefined,
        utmCampaign: undefined,
        utmContent: undefined,
      }),
    ).rejects.toMatchObject({ code: 'BLOCKED' });
  });

  it('rejects blocked phone, email, Google, password registration, password sign-in and refresh paths', async () => {
    const admin = await signInAsAdmin();
    const phone = '01012345678';
    await http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    const pendingCode = sms.lastCode(`+2${phone}`);
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'PHONE',
      value: phone,
      reason: 'test',
    });
    const codeRequest = await http.post('/v1/auth/otp/request').send({ phone }).expect(403);
    expect(codeRequest.body.error.code).toBe('BLOCKED');
    const codeVerify = await http
      .post('/v1/auth/otp/verify')
      .send({ phone, code: pendingCode })
      .expect(403);
    expect(codeVerify.body.error.code).toBe('BLOCKED');
    const passwordRegister = await http
      .post('/v1/auth/password/register')
      .send({ phone, email: 'new@example.com', password: 'Correct Horse Battery Staple!' })
      .expect(403);
    expect(passwordRegister.body.error.code).toBe('BLOCKED');

    const blockedEmail = 'blocked-google@example.com';
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'EMAIL',
      value: blockedEmail,
      reason: 'test',
    });
    const emailRequest = await http
      .post('/v1/auth/email/request')
      .send({ email: blockedEmail })
      .expect(403);
    expect(emailRequest.body.error.code).toBe('BLOCKED');
    const token = 'google-blocked-path-token-123';
    google.identities.set(token, {
      subject: 'google-blocked-path',
      email: blockedEmail,
      emailVerified: true,
      name: 'Blocked Google',
    });
    const googleSignIn = await http.post('/v1/auth/google').send({ idToken: token }).expect(403);
    expect(googleSignIn.body.error.code).toBe('BLOCKED');

    const passwordUser = await db.user.create({
      data: {
        phone: '+201155555555',
        email: 'password-blocked@example.com',
        passwordHash: await hashPassword('Correct Horse Battery Staple!'),
      },
    });
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'EMAIL',
      value: 'password-blocked@example.com',
      reason: 'test',
    });
    const wrongPassword = await http
      .post('/v1/auth/password/login')
      .send({ identifier: 'password-blocked@example.com', password: 'wrong password' })
      .expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    const correctPassword = await http
      .post('/v1/auth/password/login')
      .send({
        identifier: 'password-blocked@example.com',
        password: 'Correct Horse Battery Staple!',
      })
      .expect(403);
    expect(correctPassword.body.error.code).toBe('BLOCKED');
    expect(passwordUser.status).toBe('ACTIVE');

    const refreshTarget = await signIn('01133333333');
    await blocks.create(admin.user.id, '9.9.9.9', {
      kind: 'PHONE',
      value: '01133333333',
      reason: 'test',
    });
    const refresh = await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: refreshTarget.refreshToken })
      .expect(403);
    expect(refresh.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });
});

describe('correcting a block reason', () => {
  it('changes only the reason, keeps the audit trail and stays admin-only', async () => {
    const admin = await signInAsAdmin();
    const { entry } = await blocks.create(admin.user.id, '8.8.8.8', {
      kind: 'EMAIL',
      value: 'typo@example.com',
      reason: 'spma',
    });
    const patch = (bearer: string, id: string, body: object) =>
      http.patch(`/v1/admin/blocks/${id}`).set('Authorization', bearer).send(body);
    const { body } = await patch(admin.bearer, entry.id, { reason: ' spam ' }).expect(200);
    expect(body).toEqual({ ...entry, reason: 'spam' });
    expect(await db.auditLog.findFirstOrThrow({ where: { action: 'block.update' } })).toMatchObject(
      {
        actorId: admin.user.id,
        details: { kind: 'EMAIL', reason: 'spam', previousReason: 'spma' },
      },
    );
    await patch(admin.bearer, entry.id, { reason: ' ' }).expect(400);
    await patch(admin.bearer, admin.user.id, { reason: 'x' }).expect(404);
    const user = await signIn();
    await patch(user.bearer, entry.id, { reason: 'x' }).expect(403);
  });
});
