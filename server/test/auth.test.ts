import { describe, expect, it, vi } from 'vitest';
import { OTP_MAX_ATTEMPTS } from '../src/modules/auth/otp.js';
import { useTestApp } from './harness.js';

const { http, db, sms, google, signIn } = useTestApp();
const PHONE = '01012345678';
const E164 = '+201012345678';

describe('phone sign-in', () => {
  it('sends a code and creates the account on first verification', async () => {
    const requested = await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    expect(requested.body).toMatchObject({
      phone: E164,
      expiresInSeconds: 300,
      resendInSeconds: 60,
    });
    expect(sms.sent).toHaveLength(1);

    const verified = await http
      .post('/v1/auth/otp/verify')
      .send({ phone: PHONE, code: sms.lastCode(E164) })
      .expect(200);

    expect(verified.body).toMatchObject({
      isNewUser: true,
      user: { phone: E164, role: 'USER', onboarded: false },
    });
    expect(verified.body.accessToken).toEqual(expect.any(String));
    expect(verified.body.refreshToken).toEqual(expect.any(String));
  });

  it('signs an existing user back in without creating a second account', async () => {
    await signIn(PHONE);
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    try {
      const second = await signIn(PHONE);
      expect(second.user.id).toEqual(expect.any(String));
      expect(await db.user.count()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('accepts the same number written in different formats', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: '+20 101 234 5678' }).expect(200);
    await http
      .post('/v1/auth/otp/verify')
      .send({ phone: PHONE, code: sms.lastCode(E164) })
      .expect(200);
  });

  it('ignores a stale session on the device when signing in again', async () => {
    await http
      .post('/v1/auth/otp/request')
      .set('Authorization', 'Bearer not.a.token')
      .send({ phone: PHONE })
      .expect(200);
    await http
      .post('/v1/auth/otp/verify')
      .set('Authorization', 'Bearer not.a.token')
      .send({ phone: PHONE, code: sms.lastCode(E164) })
      .expect(200);
  });

  it('rejects numbers that are not mobile numbers', async () => {
    const response = await http
      .post('/v1/auth/otp/request')
      .send({ phone: '0223456789' })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('enforces a cooldown between codes', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const again = await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(429);
    expect(again.body.error.details).toMatchObject({ codeSent: true, phone: E164 });
    expect(again.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('counts wrong attempts and locks the code after the limit', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const realCode = sms.lastCode(E164);
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    const first = await http
      .post('/v1/auth/otp/verify')
      .send({ phone: PHONE, code: wrongCode })
      .expect(400);
    expect(first.body.error).toMatchObject({
      code: 'OTP_INVALID',
      details: { remainingAttempts: OTP_MAX_ATTEMPTS - 1 },
    });

    for (let attempt = 1; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await http.post('/v1/auth/otp/verify').send({ phone: PHONE, code: wrongCode });
    }
    const locked = await http
      .post('/v1/auth/otp/verify')
      .send({ phone: PHONE, code: realCode })
      .expect(429);
    expect(locked.body.error.code).toBe('OTP_LOCKED');
  });

  it('rejects an expired code', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    vi.useFakeTimers({ now: Date.now() + 6 * 60_000, toFake: ['Date'] });
    try {
      const response = await http
        .post('/v1/auth/otp/verify')
        .send({ phone: PHONE, code: sms.lastCode(E164) })
        .expect(400);
      expect(response.body.error.code).toBe('OTP_EXPIRED');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not accept the same code twice', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const code = sms.lastCode(E164);
    await http.post('/v1/auth/otp/verify').send({ phone: PHONE, code }).expect(200);
    await http.post('/v1/auth/otp/verify').send({ phone: PHONE, code }).expect(400);
  });

  it('stores codes hashed, never in plain text', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const challenge = await db.otpChallenge.findFirstOrThrow();
    expect(challenge.codeHash).not.toContain(sms.lastCode(E164));
  });
});

describe('sessions', () => {
  it('rotates refresh tokens and revokes the family when an old one is reused', async () => {
    const session = await signIn();
    const rotated = await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(200);
    expect(rotated.body.refreshToken).not.toBe(session.refreshToken);

    await http.post('/v1/auth/refresh').send({ refreshToken: session.refreshToken }).expect(401);
    await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(401);
  });

  it('keeps the refresh token in an httpOnly cookie for web clients', async () => {
    await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    const response = await http
      .post('/v1/auth/otp/verify')
      .set('X-Client', 'web')
      .send({ phone: PHONE, code: sms.lastCode(E164) })
      .expect(200);

    expect(response.body.refreshToken).toBeUndefined();
    const cookie = String(response.headers['set-cookie']);
    expect(cookie).toMatch(/naseh_refresh=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);

    const refreshed = await http
      .post('/v1/auth/refresh')
      .set('X-Client', 'web')
      .set('Cookie', cookie)
      .send({});
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toEqual(expect.any(String));
  });

  it('logs out one device and every device', async () => {
    const phone = await signIn();
    await http.post('/v1/auth/logout').send({ refreshToken: phone.refreshToken }).expect(204);
    await http.post('/v1/auth/refresh').send({ refreshToken: phone.refreshToken }).expect(401);

    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    try {
      const again = await signIn();
      await http.post('/v1/auth/logout-all').set('Authorization', again.bearer).expect(204);
      await http.post('/v1/auth/refresh').send({ refreshToken: again.refreshToken }).expect(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects requests without a valid access token', async () => {
    await http.get('/v1/me').expect(401);
    const response = await http
      .get('/v1/me')
      .set('Authorization', 'Bearer not-a-token')
      .expect(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('google sign-in', () => {
  it('creates an account and links it on the next sign-in', async () => {
    google.identities.set('token-aaaaaaaaaaaaaaaaaaaa', {
      subject: 'g-1',
      email: 'mona@example.com',
      emailVerified: true,
      name: 'Mona',
    });

    const first = await http
      .post('/v1/auth/google')
      .send({ idToken: 'token-aaaaaaaaaaaaaaaaaaaa' })
      .expect(200);
    expect(first.body).toMatchObject({
      isNewUser: true,
      user: { email: 'mona@example.com', name: 'Mona' },
    });

    const second = await http
      .post('/v1/auth/google')
      .send({ idToken: 'token-aaaaaaaaaaaaaaaaaaaa' })
      .expect(200);
    expect(second.body.isNewUser).toBe(false);
    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it('reports which providers are enabled', async () => {
    const response = await http.get('/v1/auth/providers').expect(200);
    expect(response.body).toEqual({
      phone: true,
      phoneSignUp: 'otp',
      email: false,
      password: true,
      google: true,
      apple: false,
    });
  });
});
