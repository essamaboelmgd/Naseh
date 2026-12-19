import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
  OTP_PEPPER: 'b'.repeat(32),
};

describe('loadEnv', () => {
  it('applies defaults and splits lists', () => {
    const env = loadEnv({ ...base, CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
    expect(env.GOOGLE_CLIENT_IDS).toEqual([]);
  });

  it('rejects short secrets', () => {
    expect(() => loadEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('refuses a fixed one-time code in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', OTP_FIXED_CODE: '123456' })).toThrow(
      /OTP_FIXED_CODE/,
    );
  });

  it('refuses SMS logging in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', SMS_PROVIDER: 'log' })).toThrow(
      /SMS_PROVIDER/,
    );
  });

  it('allows cross-site refresh cookies only in production', () => {
    expect(loadEnv(base).COOKIE_SAME_SITE).toBe('strict');
    expect(() => loadEnv({ ...base, COOKIE_SAME_SITE: 'none' })).toThrow(/COOKIE_SAME_SITE/);
    expect(
      loadEnv({ ...base, NODE_ENV: 'production', COOKIE_SAME_SITE: 'none' }).COOKIE_SAME_SITE,
    ).toBe('none');
  });
});
