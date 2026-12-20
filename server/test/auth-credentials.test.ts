import { describe, expect, it } from 'vitest';
import { totpAt } from '../src/modules/auth/credentials.js';
import { useTestApp } from './harness.js';

const mailCodes = new Map<string, string>();
const { http, db, sms, signIn } = useTestApp(
  { DEMO_OTP_CODE: '111111', TOTP_ENCRYPTION_KEY: 'a'.repeat(64) },
  {
    mail: {
      sendCode(email, code) {
        mailCodes.set(email, code);
        return Promise.resolve();
      },
    },
  },
);

describe('password, email and authenticator', () => {
  it('sets a password after recent verification and signs in with it', async () => {
    const session = await signIn();
    await http
      .post('/v1/auth/password/set')
      .set('Authorization', session.bearer)
      .send({ password: 'a long test password' })
      .expect(204);
    await http
      .post('/v1/auth/password/login')
      .send({ identifier: '01012345678', password: 'wrong password' })
      .expect(401);
    const result = await http
      .post('/v1/auth/password/login')
      .send({ identifier: '01012345678', password: 'a long test password' })
      .expect(200);
    expect(result.body.user.id).toBe(session.user.id);
  });

  it('verifies email ownership before creating or linking an account', async () => {
    const email = 'test@example.com';
    await http.post('/v1/auth/email/request').send({ email }).expect(200);
    const response = await http
      .post('/v1/auth/email/verify')
      .send({ email, code: mailCodes.get(email) })
      .expect(200);
    expect(response.body.user.email).toBe(email);
    await http
      .post('/v1/auth/email/verify')
      .send({ email, code: mailCodes.get(email) })
      .expect(400);
  });

  it('requires a fresh authenticator code on every sign-in and consumes recovery codes', async () => {
    const session = await signIn();
    await http
      .post('/v1/auth/password/set')
      .set('Authorization', session.bearer)
      .send({ password: 'a long test password' })
      .expect(204);
    const setup = await http
      .post('/v1/auth/totp/setup')
      .set('Authorization', session.bearer)
      .expect(200);
    const step = BigInt(Math.floor(Date.now() / 30_000));
    const enabled = await http
      .post('/v1/auth/totp/enable')
      .set('Authorization', session.bearer)
      .send({ code: totpAt(setup.body.secret as string, step - 1n) })
      .expect(200);
    const login = { identifier: '01012345678', password: 'a long test password' };
    const required = await http.post('/v1/auth/password/login').send(login).expect(401);
    expect(required.body.error.code).toBe('TOTP_REQUIRED');
    const recovery = (enabled.body.recoveryCodes as string[])[0]!;
    await http
      .post('/v1/auth/password/login')
      .send({ ...login, totp: recovery })
      .expect(200);
    await http
      .post('/v1/auth/password/login')
      .send({ ...login, totp: recovery })
      .expect(400);
    await http
      .post('/v1/auth/password/login')
      .send({ ...login, totp: totpAt(setup.body.secret as string, step) })
      .expect(200);
    await http
      .post('/v1/auth/password/login')
      .send({ ...login, totp: totpAt(setup.body.secret as string, step) })
      .expect(400);
  });

  it('uses the fixed code only for a provisioned, unexpired, non-admin demo account', async () => {
    const phone = '+201099999999';
    const user = await db.user.create({
      data: { phone, demoExpiresAt: new Date(Date.now() + 60_000) },
    });
    await http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    expect(sms.sent).toHaveLength(0);
    const login = await http
      .post('/v1/auth/otp/verify')
      .send({ phone, code: '111111' })
      .expect(200);
    await http
      .get('/v1/family')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(200);
    await http
      .get('/v1/telegram')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .expect(403);
    await http
      .post('/v1/auth/password/set')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ password: 'a long test password' })
      .expect(403);
    await db.user.update({ where: { id: user.id }, data: { demoExpiresAt: new Date(0) } });
    await http.get('/v1/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(401);
    await http.post('/v1/auth/otp/request').send({ phone }).expect(401);
    await http.post('/v1/auth/otp/request').send({ phone: '01012345678' }).expect(200);
    expect(sms.sent).toHaveLength(1);
  });

  it('keeps a valid phone code usable after a wrong authenticator code', async () => {
    const session = await signIn();
    const setup = await http
      .post('/v1/auth/totp/setup')
      .set('Authorization', session.bearer)
      .expect(200);
    const step = BigInt(Math.floor(Date.now() / 30_000));
    await http
      .post('/v1/auth/totp/enable')
      .set('Authorization', session.bearer)
      .send({ code: totpAt(setup.body.secret as string, step - 1n) })
      .expect(200);
    await db.otpChallenge.updateMany({
      where: { phone: '+201012345678' },
      data: { createdAt: new Date(Date.now() - 61_000) },
    });
    await http.post('/v1/auth/otp/request').send({ phone: '01012345678' }).expect(200);
    const code = sms.lastCode('+201012345678');
    await http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01012345678', code, totp: '0000000000000000' })
      .expect(400);
    await http
      .post('/v1/auth/otp/verify')
      .send({ phone: '01012345678', code, totp: totpAt(setup.body.secret as string, step) })
      .expect(200);
  });
});
