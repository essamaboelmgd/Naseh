import { decodeJwt } from 'jose';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';
import { createTokenService } from '../src/modules/auth/tokens.js';

const baseEnv = {
  DATABASE_URL: 'postgresql://localhost:5432/naseh',
  JWT_SECRET: 'a'.repeat(32),
  OTP_PEPPER: 'b'.repeat(32),
};

describe('token lifetimes', () => {
  it('uses defaults and accepts configured lifetimes', () => {
    expect(loadEnv(baseEnv)).toMatchObject({
      ACCESS_TOKEN_TTL_MINUTES: 15,
      REFRESH_TOKEN_TTL_DAYS: 30,
    });
    expect(
      loadEnv({ ...baseEnv, ACCESS_TOKEN_TTL_MINUTES: '5', REFRESH_TOKEN_TTL_DAYS: '3' }),
    ).toMatchObject({ ACCESS_TOKEN_TTL_MINUTES: 5, REFRESH_TOKEN_TTL_DAYS: 3 });
  });

  it('rejects invalid lifetimes', () => {
    expect(() => loadEnv({ ...baseEnv, ACCESS_TOKEN_TTL_MINUTES: '0' })).toThrow();
    expect(() => loadEnv({ ...baseEnv, REFRESH_TOKEN_TTL_DAYS: '366' })).toThrow();
    expect(() => loadEnv({ ...baseEnv, ACCESS_TOKEN_TTL_MINUTES: 'abc' })).toThrow();
  });

  it('signs the access token with the configured expiration', async () => {
    const tokens = createTokenService(baseEnv.JWT_SECRET, 300);
    const token = await tokens.signAccessToken({
      userId: 'user',
      role: 'USER',
      currency: 'EGP',
      currencyRevision: 0,
    });
    const claims = decodeJwt(token);
    expect(claims.exp).toBe((claims.iat ?? 0) + 300);
    expect(claims.currency).toBe('EGP');
    expect(claims.currencyRevision).toBe(0);
    expect(tokens.accessTokenExpiresIn).toBe(300);
  });
});
