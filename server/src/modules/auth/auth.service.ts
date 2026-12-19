import type { Database } from '../../lib/prisma.js';
import type { User } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { normalizeMobile } from '../../lib/phone.js';
import { presentUser } from '../users/users.presenter.js';
import type { IdTokenVerifier } from './google.js';
import type { OtpService } from './otp.js';
import type { SessionStore } from './sessions.js';
import { defaultCategoriesCreate } from '../categories/defaults.js';
import type { TokenService } from './tokens.js';

interface AuthServiceDeps {
  db: Database;
  otp: OtpService;
  sessions: SessionStore;
  tokens: TokenService;
  google: IdTokenVerifier;
}

export function createAuthService({ db, otp, sessions, tokens, google }: AuthServiceDeps) {
  function requirePhone(input: string) {
    const phone = normalizeMobile(input);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid mobile number', { field: 'phone' });
    return phone;
  }

  async function issue(user: User, userAgent: string | undefined, isNewUser: boolean) {
    if (user.status === 'SUSPENDED')
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended');
    const authenticatedAt = new Date();
    const [accessToken, refreshToken] = await Promise.all([
      tokens.signAccessToken({
        userId: user.id,
        role: user.role,
        currency: user.currency,
        currencyRevision: user.currencyRevision,
        authTime: authenticatedAt.getTime(),
      }),
      sessions.create(user.id, userAgent, undefined, authenticatedAt),
    ]);
    return {
      accessToken,
      accessTokenExpiresIn: tokens.accessTokenExpiresIn,
      refreshToken,
      isNewUser,
      user: presentUser(user),
    };
  }

  async function requestCode(phoneInput: string) {
    const phone = requirePhone(phoneInput);
    return { phone, ...(await otp.request(phone)) };
  }

  async function signInWithPhone(phoneInput: string, code: string, userAgent?: string) {
    const phone = requirePhone(phoneInput);
    await otp.verify(phone, code);

    const existing = await db.user.findUnique({ where: { phone } });
    const user =
      existing ??
      (await db.user.create({ data: { phone, categories: defaultCategoriesCreate() } }));
    return issue(user, userAgent, !existing);
  }

  async function signInWithGoogle(idToken: string, userAgent?: string) {
    const identity = await google.verify(idToken);

    const linked = await db.identity.findUnique({
      where: { provider_subject: { provider: 'GOOGLE', subject: identity.subject } },
      include: { user: true },
    });
    if (linked) return issue(linked.user, userAgent, false);

    const email = identity.emailVerified ? identity.email : null;
    const byEmail = email ? await db.user.findUnique({ where: { email } }) : null;
    const user =
      byEmail ??
      (await db.user.create({
        data: { email, name: identity.name, categories: defaultCategoriesCreate() },
      }));

    await db.identity.create({
      data: { userId: user.id, provider: 'GOOGLE', subject: identity.subject },
    });
    return issue(user, userAgent, !byEmail);
  }

  async function refresh(refreshToken: string, userAgent?: string) {
    const rotated = await sessions.rotate(refreshToken, userAgent);
    const user = await db.user.findUniqueOrThrow({ where: { id: rotated.userId } });
    if (user.status === 'SUSPENDED') {
      await sessions.revokeAllForUser(user.id);
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended');
    }
    return {
      accessToken: await tokens.signAccessToken({
        userId: user.id,
        role: user.role,
        currency: user.currency,
        currencyRevision: user.currencyRevision,
        authTime: rotated.authenticatedAt.getTime(),
      }),
      accessTokenExpiresIn: tokens.accessTokenExpiresIn,
      refreshToken: rotated.refreshToken,
      isNewUser: false,
      user: presentUser(user),
    };
  }

  return {
    providers: () => ({ phone: true, google: google.enabled, apple: false }),
    requestCode,
    signInWithPhone,
    signInWithGoogle,
    refresh,
    signOut: (refreshToken: string) => sessions.revoke(refreshToken),
    signOutEverywhere: (userId: string) => sessions.revokeAllForUser(userId),
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
