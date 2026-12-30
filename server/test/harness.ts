import supertest from 'supertest';
import { randomUUID } from 'node:crypto';
import { decodeJwt } from 'jose';
import { afterAll, beforeEach, inject } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createContainer, type Overrides } from '../src/container.js';
import { createLogger } from '../src/lib/logger.js';
import { createDatabase } from '../src/lib/prisma.js';
import type { IdTokenVerifier, VerifiedIdentity } from '../src/modules/auth/google.js';
import type { SmsSender } from '../src/modules/auth/sms.js';

export const SECRET = 's'.repeat(40);

export class FakeSms implements SmsSender {
  readonly sent: { phone: string; message: string }[] = [];

  constructor(readonly enabled = true) {}

  send(phone: string, message: string) {
    this.sent.push({ phone, message });
    return Promise.resolve();
  }

  lastCode(phone: string) {
    const message = this.sent.findLast((entry) => entry.phone === phone)?.message;
    const code = message?.match(/\d{6}/)?.[0];
    if (!code) throw new Error(`No code sent to ${phone}`);
    return code;
  }
}

export class FakeGoogle implements IdTokenVerifier {
  readonly enabled = true;
  readonly identities = new Map<string, VerifiedIdentity>();

  verify(idToken: string) {
    const identity = this.identities.get(idToken);
    return identity ? Promise.resolve(identity) : Promise.reject(new Error('unknown token'));
  }
}

export function useTestApp(overrides: Record<string, string> = {}, services: Overrides = {}) {
  const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: inject('databaseUrl'),
    JWT_SECRET: SECRET,
    OTP_PEPPER: SECRET,
    CORS_ORIGINS: 'http://localhost:5173',
    STOCKS_ENABLED: 'true',
    ...overrides,
  });
  const db = createDatabase(env.DATABASE_URL);
  const sms = new FakeSms(env.NODE_ENV !== 'production' || env.SMS_PROVIDER !== 'none');
  const google = new FakeGoogle();
  const container = createContainer(env, db, createLogger(env), { sms, google, ...services });
  const { app } = createApp(container);
  const http = new Proxy(supertest(app), {
    get(target, property, receiver) {
      if (
        property !== 'post' &&
        property !== 'patch' &&
        property !== 'put' &&
        property !== 'delete'
      )
        return Reflect.get(target, property, receiver) as unknown;
      return (path: string) => {
        const request = target[property](path);
        // Each test request represents a newly opened form unless it specifies a revision.
        const set = request.set.bind(request);
        request.set = ((field: string | Record<string, string>, value?: string) => {
          if (typeof field === 'string') {
            if (field.toLowerCase() === 'authorization' && value?.startsWith('Bearer ')) {
              try {
                const revision = decodeJwt(value.slice(7)).currencyRevision;
                if (typeof revision === 'number') set('Currency-Revision', String(revision));
              } catch {
                // Invalid bearer tokens are exercised by authentication tests.
              }
            }
            return set(field, value ?? '');
          }
          return set(field);
        }) as typeof request.set;
        if (property === 'post') set('Idempotency-Key', randomUUID());
        return request;
      };
    },
  });

  beforeEach(async () => {
    sms.sent.length = 0;
    google.identities.clear();
    await db.$executeRawUnsafe(
      'TRUNCATE "AuditLog", "PriceQuote", "Subscription", "Session", "Identity", "OtpChallenge", "SignInLockout", "User" CASCADE',
    );
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  async function signIn(phone = '01012345678') {
    await http.post('/v1/auth/otp/request').send({ phone }).expect(200);
    const normalized = `+2${phone}`;
    const response = await http
      .post('/v1/auth/otp/verify')
      .send({ phone, code: sms.lastCode(normalized) })
      .expect(200);
    const body = response.body as {
      accessToken: string;
      refreshToken: string;
      user: { id: string; hasPassword: boolean };
    };
    return { ...body, bearer: `Bearer ${body.accessToken}` };
  }

  async function signInAsAdmin(phone = '01099999999') {
    const session = await signIn(phone);
    await db.user.update({ where: { id: session.user.id }, data: { role: 'ADMIN' } });
    const refreshed = await http
      .post('/v1/auth/refresh')
      .send({ refreshToken: session.refreshToken })
      .expect(200);
    const body = refreshed.body as {
      accessToken: string;
      user: { id: string; hasPassword: boolean };
    };
    return { ...body, bearer: `Bearer ${body.accessToken}` };
  }

  async function refreshSession(refreshToken: string) {
    const response = await http.post('/v1/auth/refresh').send({ refreshToken }).expect(200);
    const body = response.body as { accessToken: string; refreshToken: string };
    return { ...body, bearer: `Bearer ${body.accessToken}` };
  }

  return { http, db, sms, google, container, signIn, signInAsAdmin, refreshSession };
}
