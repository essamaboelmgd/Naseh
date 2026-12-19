import { SignJWT, jwtVerify, errors } from 'jose';
import { AppError } from '../../lib/errors.js';

const ISSUER = 'naseh';
const AUDIENCE = 'naseh-api';

export interface AccessClaims {
  userId: string;
  role: 'USER' | 'ADMIN';
  authTime?: number;
  currency: string | null;
  currencyRevision: number | null;
}

export interface TokenService {
  readonly accessTokenExpiresIn: number;
  signAccessToken(
    claims: AccessClaims & { currency: string; currencyRevision: number },
  ): Promise<string>;
  verifyAccessToken(token: string): Promise<AccessClaims>;
}

export function createTokenService(secret: string, accessTokenExpiresIn: number): TokenService {
  const key = new TextEncoder().encode(secret);

  return {
    accessTokenExpiresIn,
    signAccessToken: ({ userId, role, currency, currencyRevision, authTime = Date.now() }) =>
      new SignJWT({ role, currency, currencyRevision, authTime })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(`${accessTokenExpiresIn}s`)
        .sign(key),

    async verifyAccessToken(token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
        });
        if (!payload.sub || (payload.role !== 'USER' && payload.role !== 'ADMIN')) {
          throw new AppError('UNAUTHENTICATED', 'Malformed access token');
        }
        const authTime =
          typeof payload.authTime === 'number' && Number.isSafeInteger(payload.authTime)
            ? payload.authTime
            : 0;
        // Existing tokens can still read data, but cannot authorize currency-sensitive writes.
        if (
          payload.currency !== undefined &&
          (typeof payload.currency !== 'string' || !/^[A-Z]{3}$/.test(payload.currency))
        ) {
          throw new AppError('UNAUTHENTICATED', 'Malformed access token');
        }
        if (
          payload.currencyRevision !== undefined &&
          (typeof payload.currencyRevision !== 'number' ||
            !Number.isSafeInteger(payload.currencyRevision) ||
            payload.currencyRevision < 0)
        ) {
          throw new AppError('UNAUTHENTICATED', 'Malformed access token');
        }
        return {
          userId: payload.sub,
          role: payload.role,
          authTime,
          currency: payload.currency ?? null,
          currencyRevision: payload.currencyRevision ?? null,
        };
      } catch (error) {
        if (error instanceof AppError) throw error;
        const expired = error instanceof errors.JWTExpired;
        throw new AppError(
          'UNAUTHENTICATED',
          expired ? 'Access token expired' : 'Invalid access token',
        );
      }
    },
  };
}
