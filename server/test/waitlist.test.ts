import { beforeEach, describe, expect, it } from 'vitest';
import { useTestApp } from './harness.js';

const open = useTestApp();
const closed = useTestApp({ WAITLIST_MODE: 'true' });

beforeEach(async () => {
  await open.db.$executeRawUnsafe('TRUNCATE "WaitlistEntry"');
});

const joinBody = { name: 'منى', phone: '01012345678', source: 'web' };

describe('launch status', () => {
  it('reports waitlist off by default', async () => {
    const response = await open.http.get('/v1/public/launch').expect(200);
    expect(response.body).toEqual({ waitlist: false });
  });

  it('reports waitlist on when WAITLIST_MODE is set', async () => {
    const response = await closed.http.get('/v1/public/launch').expect(200);
    expect(response.body).toEqual({ waitlist: true });
  });
});

describe('joining the waitlist', () => {
  it('returns the position, in order of joining', async () => {
    const first = await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    const second = await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, name: 'أحمد', phone: '01112345678', email: 'A@Example.com' })
      .expect(201);
    expect(first.body).toEqual({ position: 1 });
    expect(second.body).toEqual({ position: 2 });
    const stored = await open.db.waitlistEntry.findUniqueOrThrow({
      where: { phone: '+201112345678' },
    });
    expect(stored).toMatchObject({ email: 'a@example.com', source: 'web' });
  });

  it('is idempotent for the same number written differently', async () => {
    await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, name: 'غيره', phone: '+20 101 234 5678', source: 'mobile' })
      .expect(201);
    const again = await open.http.post('/v1/waitlist').send(joinBody).expect(201);
    expect(again.body).toEqual({ position: 1 });
    expect(await open.db.waitlistEntry.count()).toBe(1);
    expect((await open.db.waitlistEntry.findFirstOrThrow()).name).toBe('منى');
  });

  it('rejects bad input', async () => {
    const invalidPhone = await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, phone: '12345678' })
      .expect(400);
    expect(invalidPhone.body.error.code).toBe('VALIDATION_FAILED');
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, name: ' ' })
      .expect(400);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, email: 'nope' })
      .expect(400);
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, source: 'sms' })
      .expect(400);
    expect(await open.db.waitlistEntry.count()).toBe(0);
  });

  it('accepts an empty email as no email', async () => {
    await open.http
      .post('/v1/waitlist')
      .send({ ...joinBody, email: '' })
      .expect(201);
    expect((await open.db.waitlistEntry.findFirstOrThrow()).email).toBeNull();
  });
});

describe('waitlist mode sign-in', () => {
  it('refuses new phones with WAITLIST_ONLY', async () => {
    const response = await closed.http
      .post('/v1/auth/otp/request')
      .send({ phone: '01077777777' })
      .expect(403);
    expect(response.body.error.code).toBe('WAITLIST_ONLY');
    expect(response.body.error.message).toContain('قايمة الانتظار');
    expect(closed.sms.sent).toHaveLength(0);
    await closed.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01077777777', code: '123456' })
      .expect(403);
    await closed.http
      .post('/v1/auth/password/register')
      .send({ phone: '01077777777', password: 'a-long-password-1' })
      .expect(403);
    expect(await closed.db.user.count()).toBe(0);
  });

  it('still lets existing users sign in', async () => {
    await closed.db.user.create({
      data: { phone: '+201088888888', phoneVerifiedAt: new Date() },
    });
    await closed.http.post('/v1/auth/otp/request').send({ phone: '01088888888' }).expect(200);
    const verified = await closed.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01088888888', code: closed.sms.lastCode('+201088888888') })
      .expect(200);
    expect(verified.body.isNewUser).toBe(false);
  });

  it('opens sign-up for everyone when the mode is off', async () => {
    await open.http.post('/v1/auth/otp/request').send({ phone: '01077777777' }).expect(200);
    const verified = await open.http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01077777777', code: open.sms.lastCode('+201077777777') })
      .expect(200);
    expect(verified.body.isNewUser).toBe(true);
  });
});

describe('admin waitlist', () => {
  it('is closed to anonymous callers and regular users', async () => {
    await open.http.get('/v1/admin/waitlist').expect(401);
    const user = await open.signIn('01011111111');
    await open.http.get('/v1/admin/waitlist').set('Authorization', user.bearer).expect(403);
  });

  it('lists entries newest first with the total', async () => {
    const admin = await open.signInAsAdmin();
    for (const [index, phone] of ['01012345678', '01112345678', '01212345678'].entries()) {
      await open.http
        .post('/v1/waitlist')
        .send({ ...joinBody, name: `شخص ${index + 1}`, phone })
        .expect(201);
    }
    const response = await open.http
      .get('/v1/admin/waitlist?pageSize=2')
      .set('Authorization', admin.bearer)
      .expect(200);
    expect(response.body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    expect(response.body.items.map((item: { name: string }) => item.name)).toEqual([
      'شخص 3',
      'شخص 2',
    ]);
    expect(response.body.items[0]).toMatchObject({ phone: '+201212345678', source: 'web' });
  });
});
