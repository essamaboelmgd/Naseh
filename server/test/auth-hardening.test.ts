import { describe, expect, it, vi } from 'vitest';
import { OTP_HOURLY_LIMIT } from '../src/modules/auth/otp.js';
import { SIGN_IN_MAX_FAILURES } from '../src/modules/auth/lockout.js';
import { useTestApp } from './harness.js';

const mailCodes = new Map<string, string>();
const { http, db, sms, google, signIn } = useTestApp(
  { SMTP_HOST: 'smtp.example.test', SMTP_FROM: 'auth@example.test' },
  {
    mail: {
      enabled: true,
      sendWaitlistConfirmation: () => Promise.resolve(),
      sendCode(email, code) {
        mailCodes.set(email, code);
        return Promise.resolve();
      },
    },
  },
);

const PHONE = '01012345678';
const E164 = '+201012345678';
const PASSWORD = 'a long test password';

async function userWithPassword() {
  const session = await signIn(PHONE);
  await http
    .post('/v1/auth/password/set')
    .set('Authorization', session.bearer)
    .send({ password: PASSWORD })
    .expect(204);
  return session;
}

const wrongLogin = (identifier = PHONE) =>
  http.post('/v1/auth/password/login').send({ identifier, password: 'wrong password' });

describe('simultaneous code requests', () => {
  it('sends one code when the same phone is requested at once', async () => {
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => http.post('/v1/auth/otp/request').send({ phone: PHONE })),
    );
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(5);
    expect(sms.sent).toHaveLength(1);
    expect(await db.otpChallenge.count({ where: { phone: E164 } })).toBe(1);
  });

  it('sends one email code when the same address is requested at once', async () => {
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        http.post('/v1/auth/email/request').send({ email: 'race@example.com' }),
      ),
    );
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await db.otpChallenge.count({ where: { phone: 'email:race@example.com' } })).toBe(1);
  });

  it('never exceeds the hourly limit under concurrency', async () => {
    const old = new Date(Date.now() - 10 * 60_000);
    await db.otpChallenge.createMany({
      data: Array.from({ length: OTP_HOURLY_LIMIT - 2 }, () => ({
        phone: E164,
        codeHash: 'x',
        expiresAt: old,
        createdAt: old,
      })),
    });
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => http.post('/v1/auth/otp/request').send({ phone: PHONE })),
    );
    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await db.otpChallenge.count({ where: { phone: E164 } })).toBe(OTP_HOURLY_LIMIT - 1);
  });
});

describe('password lockout', () => {
  it('locks the account after repeated failures, even with the right password', async () => {
    await userWithPassword();
    for (let i = 0; i < SIGN_IN_MAX_FAILURES; i++) await wrongLogin().expect(401);

    const locked = await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(429);
    expect(locked.body.error.code).toBe('SIGN_IN_LOCKED');
    expect(locked.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('applies across the same account written in different formats and addresses', async () => {
    await userWithPassword();
    for (let i = 0; i < SIGN_IN_MAX_FAILURES; i++)
      await wrongLogin(i % 2 ? '+201012345678' : PHONE)
        .set('X-Forwarded-For', `10.0.0.${i}`)
        .expect(401);
    const locked = await wrongLogin('+20 101 234 5678').expect(429);
    expect(locked.body.error.code).toBe('SIGN_IN_LOCKED');
  });

  it('locks unknown identifiers the same way so existence is not revealed', async () => {
    const unknown = 'nobody@example.com';
    for (let i = 0; i < SIGN_IN_MAX_FAILURES; i++) {
      const response = await wrongLogin(unknown).expect(401);
      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    }
    const locked = await wrongLogin(unknown).expect(429);
    expect(locked.body.error.code).toBe('SIGN_IN_LOCKED');
  });

  it('resets the failure count after a successful sign-in', async () => {
    await userWithPassword();
    for (let i = 0; i < SIGN_IN_MAX_FAILURES - 1; i++) await wrongLogin().expect(401);
    await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(200);
    for (let i = 0; i < SIGN_IN_MAX_FAILURES - 1; i++) await wrongLogin().expect(401);
    await http
      .post('/v1/auth/password/login')
      .send({ identifier: PHONE, password: PASSWORD })
      .expect(200);
  });

  it('allows sign-in again once the lock expires', async () => {
    await userWithPassword();
    for (let i = 0; i < SIGN_IN_MAX_FAILURES; i++) await wrongLogin().expect(401);
    vi.useFakeTimers({ now: Date.now() + 16 * 60_000, toFake: ['Date'] });
    try {
      await http
        .post('/v1/auth/password/login')
        .send({ identifier: PHONE, password: PASSWORD })
        .expect(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('never allows more wrong guesses than the limit at once', async () => {
    await userWithPassword();
    const results = await Promise.all(Array.from({ length: 12 }, () => wrongLogin()));
    expect(results.filter((r) => r.status === 401).length).toBeLessThanOrEqual(
      SIGN_IN_MAX_FAILURES,
    );
  });
});

describe('simultaneous first Google sign-ins', () => {
  it.each([true, false])('lets both succeed with one account (email %s)', async (withEmail) => {
    google.identities.set('token-race-aaaaaaaaaaaa', {
      subject: 'g-race',
      email: withEmail ? 'race@example.com' : null,
      emailVerified: withEmail,
      name: 'Racer',
    });
    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        http.post('/v1/auth/google').send({ idToken: 'token-race-aaaaaaaaaaaa' }),
      ),
    );
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    const ids = new Set(responses.map((r) => (r.body as { user: { id: string } }).user.id));
    expect(ids.size).toBe(1);
    expect(await db.identity.count({ where: { subject: 'g-race' } })).toBe(1);
    expect(await db.user.count()).toBe(1);
  });
});

describe('suspended accounts and code requests', () => {
  it('does not send a phone code but answers like a normal request', async () => {
    const user = await signIn(PHONE);
    await db.user.update({ where: { id: user.user.id }, data: { status: 'SUSPENDED' } });
    sms.sent.length = 0;

    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    let suspended;
    try {
      suspended = await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(200);
    } finally {
      vi.useRealTimers();
    }
    const fresh = await http
      .post('/v1/auth/otp/request')
      .send({ phone: '01123456789' })
      .expect(200);
    expect(sms.sent.map((m) => m.phone)).toEqual(['+201123456789']);
    expect(Object.keys(suspended.body as object).sort()).toEqual(
      Object.keys(fresh.body as object).sort(),
    );
    const again = await http.post('/v1/auth/otp/request').send({ phone: PHONE }).expect(429);
    expect(again.body.error.details).toMatchObject({ codeSent: true });
  });

  it('does not send an email code to a suspended account', async () => {
    const email = 'suspended@example.com';
    await db.user.create({ data: { email, status: 'SUSPENDED' } });
    await http.post('/v1/auth/email/request').send({ email }).expect(200);
    expect(mailCodes.has(email)).toBe(false);
    await http.post('/v1/auth/email/request').send({ email: 'other@example.com' }).expect(200);
    expect(mailCodes.has('other@example.com')).toBe(true);
  });
});
