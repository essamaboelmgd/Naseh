import type { Env } from './config/env.js';
import type { Logger } from './lib/logger.js';
import type { Database } from './lib/prisma.js';
import { createAdminService } from './modules/admin/admin.service.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createGoogleVerifier, type IdTokenVerifier } from './modules/auth/google.js';
import { createOtpService } from './modules/auth/otp.js';
import { createSessionStore } from './modules/auth/sessions.js';
import { createSmsSender, type SmsSender } from './modules/auth/sms.js';
import { createTokenService } from './modules/auth/tokens.js';
import { createSubscriptionService } from './modules/subscriptions/subscriptions.service.js';
import { createUserService } from './modules/users/users.service.js';

export interface Overrides {
  sms?: SmsSender;
  google?: IdTokenVerifier;
}

export function createContainer(env: Env, db: Database, logger: Logger, overrides: Overrides = {}) {
  const tokens = createTokenService(env.JWT_SECRET);
  const sessions = createSessionStore(db);
  const otp = createOtpService({
    db,
    sms: overrides.sms ?? createSmsSender(env.NODE_ENV, logger),
    pepper: env.OTP_PEPPER,
    fixedCode: env.OTP_FIXED_CODE,
  });
  const google = overrides.google ?? createGoogleVerifier(env.GOOGLE_CLIENT_IDS);
  const subscriptions = createSubscriptionService(db);

  return {
    env,
    db,
    logger,
    tokens,
    auth: createAuthService({ db, otp, sessions, tokens, google }),
    users: createUserService(db, subscriptions),
    subscriptions,
    admin: createAdminService({ db, subscriptions, sessions }),
  };
}

export type Container = ReturnType<typeof createContainer>;
