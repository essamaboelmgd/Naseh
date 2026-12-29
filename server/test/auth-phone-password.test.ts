import { describe, expect, it } from 'vitest';
import { SIGN_IN_MAX_FAILURES } from '../src/modules/auth/lockout.js';
import { FakeSms, useTestApp } from './harness.js';

const PHONE = '01012345678';
const E164 = '+201012345678';
const EMAIL = 'mona@example.com';
const PASSWORD = 'a long test password';

describe('phone and password sign-up while SMS is disabled', () => {
  const sms = new FakeSms(false);
  const { http, db } = useTestApp({}, { sms });

  const register = (phone = PHONE, password = PASSWORD, email = EMAIL) =>
    http.post('/v1/auth/password/register').send({ phone, email, password });

  it('reports password-only phone sign-up', async () => {
    const response = await http.get('/v1/auth/providers').expect(200);
    expect(response.body.phoneSignUp).toBe('password');
  });

  it('creates an unverified phone account and signs in with the password', async () => {
    const created = await register().expect(200);
    expect(created.body.isNewUser).toBe(true);
    expect(created.body.user.phone).toBe(E164);
    const stored = await db.user.findUniqueOrThrow({ where: { phone: E164 } });
    expect(stored.phoneVerifiedAt).toBeNull();
    expect(stored.passwordHash).toMatch(/^scrypt\$/);

    const login = await http
      .post('/v1/auth/password/login')
      .send({ identifier: '+20 101 234 5678', password: PASSWORD })
      .expect(200);
    expect(login.body.user.id).toBe(created.body.user.id);
    expect(sms.sent).toHaveLength(0);
  });

  it('signs in with the email as well', async () => {
    const created = await register(PHONE, PASSWORD, ' Mona@Example.com ').expect(200);
    expect(created.body.user.email).toBe(EMAIL);
    const login = await http
      .post('/v1/auth/password/login')
      .send({ identifier: 'MONA@example.com', password: PASSWORD })
      .expect(200);
    expect(login.body.user.id).toBe(created.body.user.id);
  });

  it('needs an email and an Egyptian mobile', async () => {
    await http
      .post('/v1/auth/password/register')
      .send({ phone: PHONE, password: PASSWORD })
      .expect(400);
    await register(PHONE, PASSWORD, 'nope').expect(400);
    const foreign = await register('+966512345678').expect(400);
    expect(foreign.body.error.details.field).toBe('phone');
    expect(await db.user.count()).toBe(0);
  });

  it('refuses an email that is already on another account', async () => {
    await register().expect(200);
    const again = await register('01112345678').expect(409);
    expect(again.body.error.details.reason).toBe('ACCOUNT_EXISTS');
    expect(await db.user.count()).toBe(1);
  });

  it('rejects weak passwords and invalid numbers', async () => {
    await register(PHONE, 'short').expect(400);
    await register('12345', PASSWORD).expect(400);
    expect(await db.user.count()).toBe(0);
  });

  it('refuses a number that already has an account without revealing which', async () => {
    await register().expect(200);
    const again = await register(PHONE, 'another long password').expect(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });

  it('shares one number between simultaneous sign-ups', async () => {
    const responses = await Promise.all(Array.from({ length: 4 }, () => register()));
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await db.user.count()).toBe(1);
  });

  it('throttles repeated sign-up attempts on a taken number without locking the owner out', async () => {
    await register().expect(200);
    let status = 0;
    for (let i = 0; i <= SIGN_IN_MAX_FAILURES + 1 && status !== 429; i++) {
      status = (await register()).status;
    }
    expect(status).toBe(429);
    await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(200);
  });

  it('locks password sign-in after repeated failures', async () => {
    await register().expect(200);
    for (let i = 0; i < SIGN_IN_MAX_FAILURES; i++) {
      await http
        .post('/v1/auth/password/login')
        .send({ identifier: PHONE, password: 'wrong password' });
    }
    const locked = await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(429);
    expect(locked.body.error.code).toBe('SIGN_IN_LOCKED');
    expect(locked.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe('phone sign-up while SMS delivery works', () => {
  const { http, db, signIn } = useTestApp();

  it('reports code sign-up and refuses password-only registration', async () => {
    const providers = await http.get('/v1/auth/providers').expect(200);
    expect(providers.body.phoneSignUp).toBe('otp');
    const response = await http
      .post('/v1/auth/password/register')
      .send({ phone: PHONE, email: EMAIL, password: PASSWORD })
      .expect(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
    expect(await db.user.count()).toBe(0);
  });

  it('marks a code sign-up as verified and lets the fresh session set a password', async () => {
    const session = await signIn(PHONE);
    const stored = await db.user.findUniqueOrThrow({ where: { phone: E164 } });
    expect(stored.phoneVerifiedAt).not.toBeNull();
    await http
      .post('/v1/auth/password/set')
      .set('Authorization', session.bearer)
      .send({ password: PASSWORD })
      .expect(204);
    await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(200);
  });
});

describe('verifying an unverified phone account by code later', () => {
  const sms = new FakeSms(false);
  const { http, db } = useTestApp({}, { sms });

  it('proves ownership by code, clears the unproven password and revokes old sessions', async () => {
    const created = await http
      .post('/v1/auth/password/register')
      .send({ phone: PHONE, email: EMAIL, password: PASSWORD })
      .expect(200);
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const verified = await http
      .post('/v1/auth/otp/verify')
      .send({ phone: PHONE, code: sms.lastCode(E164) })
      .expect(200);
    expect(verified.body.user.id).toBe(created.body.user.id);
    const stored = await db.user.findUniqueOrThrow({ where: { phone: E164 } });
    expect(stored.phoneVerifiedAt).not.toBeNull();
    expect(stored.passwordHash).toBeNull();
    await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: created.body.refreshToken })
      .expect(401);
  });
});

describe('an email that was typed at sign-up but never proven', () => {
  const { http, db, google } = useTestApp({}, { sms: new FakeSms(false) });
  const withGoogle = (token: string) => http.post('/v1/auth/google').send({ idToken: token });
  const TOKEN = 'google-token-for-mona-1234';
  const setup = async () => {
    google.identities.set(TOKEN, {
      subject: 'google-mona',
      email: EMAIL,
      emailVerified: true,
      name: 'Mona',
    });
    const created = await http
      .post('/v1/auth/password/register')
      .send({ phone: PHONE, email: EMAIL, password: PASSWORD })
      .expect(200);
    return created.body as { accessToken: string; user: { id: string } };
  };

  it('does not open the account for the Google owner of that email', async () => {
    await setup();
    const response = await withGoogle(TOKEN).expect(409);
    expect(response.body.error.details.reason).toBe('EMAIL_NOT_CONFIRMED');
    expect(await db.identity.count()).toBe(0);
  });

  it('opens it once the account itself linked Google', async () => {
    const { accessToken, user } = await setup();
    await http
      .post('/v1/auth/link/google')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ idToken: TOKEN })
      .expect(204);
    const session = await withGoogle(TOKEN).expect(200);
    expect(session.body.user.id).toBe(user.id);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt).not.toBe(
      null,
    );
  });

  it('gives the email to the account that proves it', async () => {
    const squatter = await setup();
    const created = await http
      .post('/v1/auth/password/register')
      .send({ phone: '01112345678', email: 'other@example.com', password: PASSWORD })
      .expect(200);
    const owner = created.body as { accessToken: string; user: { id: string } };
    // An account from before sign-up asked for an email.
    await db.user.update({ where: { id: owner.user.id }, data: { email: null } });
    await http
      .post('/v1/auth/link/google')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ idToken: TOKEN })
      .expect(204);
    expect((await db.user.findUniqueOrThrow({ where: { id: owner.user.id } })).email).toBe(EMAIL);
    const old = await db.user.findUniqueOrThrow({ where: { id: squatter.user.id } });
    expect(old).toMatchObject({ email: null, phone: E164 });
  });
});
