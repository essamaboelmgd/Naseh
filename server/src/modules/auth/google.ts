import { createRemoteJWKSet, jwtVerify } from 'jose';
import { AppError } from '../../lib/errors.js';

export interface VerifiedIdentity {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export interface IdTokenVerifier {
  readonly enabled: boolean;
  verify(idToken: string): Promise<VerifiedIdentity>;
}

const GOOGLE_JWKS = new URL('https://www.googleapis.com/oauth2/v3/certs');
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export function createGoogleVerifier(clientIds: string[]): IdTokenVerifier {
  const keys = createRemoteJWKSet(GOOGLE_JWKS);

  return {
    enabled: clientIds.length > 0,
    async verify(idToken) {
      if (clientIds.length === 0)
        throw new AppError('PROVIDER_DISABLED', 'Google sign-in is not configured');
      try {
        const { payload } = await jwtVerify(idToken, keys, {
          issuer: GOOGLE_ISSUERS,
          audience: clientIds,
        });
        if (!payload.sub) throw new Error('missing subject');
        return {
          subject: payload.sub,
          email: typeof payload.email === 'string' ? payload.email.toLowerCase() : null,
          emailVerified: payload.email_verified === true,
          name: typeof payload.name === 'string' ? payload.name : null,
        };
      } catch {
        throw new AppError('UNAUTHENTICATED', 'Google token could not be verified');
      }
    },
  };
}
