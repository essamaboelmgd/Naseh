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
import { assertDemoAccess } from './demo-access.js';
import { checkPassword, hashPassword, type createCredentialsService } from './credentials.js';
import type { createAuthMail } from './mail.js';

interface AuthServiceDeps {
  db: Database;
  otp: OtpService;
  sessions: SessionStore;
  tokens: TokenService;
  google: IdTokenVerifier;
  credentials: ReturnType<typeof createCredentialsService>;
  mail: ReturnType<typeof createAuthMail>;
  demoEnabled: boolean;
}

export function createAuthService({
  db,
  otp,
  sessions,
  tokens,
  google,
  credentials,
  mail,
  demoEnabled,
}: AuthServiceDeps) {
  function requirePhone(input: string) {
    const phone = normalizeMobile(input);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid mobile number', { field: 'phone' });
    return phone;
  }

  async function issue(
    user: User,
    userAgent: string | undefined,
    isNewUser: boolean,
    totp?: string,
    factorVerified = false,
  ) {
    assertDemoAccess(user, demoEnabled);
    if (user.status === 'SUSPENDED')
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended');
    if (user.totpEnabledAt && !factorVerified) await credentials.consume(user.id, totp);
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

  async function signInWithPhone(
    phoneInput: string,
    code: string,
    userAgent?: string,
    totp?: string,
  ) {
    const phone = requirePhone(phoneInput);
    const existing = await db.user.findUnique({ where: { phone } });
    if (existing?.totpEnabledAt && !totp)
      throw new AppError('TOTP_REQUIRED', 'Enter your authenticator code');
    await otp.verify(
      phone,
      code,
      existing?.totpEnabledAt ? () => credentials.consume(existing.id, totp) : undefined,
    );

    const user =
      existing ??
      (await db.user.create({ data: { phone, categories: defaultCategoriesCreate() } }));
    return issue(user, userAgent, !existing, totp, Boolean(existing?.totpEnabledAt));
  }

  async function signInWithGoogle(idToken: string, userAgent?: string, totp?: string) {
    const identity = await google.verify(idToken);

    const linked = await db.identity.findUnique({
      where: { provider_subject: { provider: 'GOOGLE', subject: identity.subject } },
      include: { user: true },
    });
    if (linked) return issue(linked.user, userAgent, false, totp);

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
    return issue(user, userAgent, !byEmail, totp);
  }

  const normalizeEmail = (email: string) => email.trim().toLowerCase();
  async function requestEmail(emailInput: string) {
    const email = normalizeEmail(emailInput);
    const result = await otp.requestFor(`email:${email}`, (code) => mail.sendCode(email, code));
    return { expiresInSeconds: result.expiresInSeconds, resendInSeconds: result.resendInSeconds };
  }
  async function signInWithEmail(
    emailInput: string,
    code: string,
    userAgent?: string,
    totp?: string,
  ) {
    const email = normalizeEmail(emailInput);
    const existing = await db.user.findUnique({ where: { email } });
    if (existing?.totpEnabledAt && !totp)
      throw new AppError('TOTP_REQUIRED', 'Enter your authenticator code');
    await otp.verify(
      `email:${email}`,
      code,
      existing?.totpEnabledAt ? () => credentials.consume(existing.id, totp) : undefined,
    );
    const user =
      existing ??
      (await db.user.create({
        data: { email, categories: defaultCategoriesCreate() },
      }));
    return issue(user, userAgent, !existing, totp, Boolean(existing?.totpEnabledAt));
  }
  async function signInWithPassword(
    identifier: string,
    password: string,
    userAgent?: string,
    totp?: string,
  ) {
    const email = identifier.includes('@') ? normalizeEmail(identifier) : null;
    const phone = email ? null : normalizeMobile(identifier);
    const user = email
      ? await db.user.findUnique({ where: { email } })
      : phone
        ? await db.user.findUnique({ where: { phone } })
        : null;
    if (!(await checkPassword(password, user?.passwordHash ?? null)) || !user)
      throw new AppError('UNAUTHENTICATED', 'Invalid sign-in credentials');
    return issue(user, userAgent, false, totp);
  }
  function requireRecent(authTime: number) {
    const age = Date.now() - authTime;
    if (age < 0 || age > 10 * 60_000)
      throw new AppError('UNAUTHENTICATED', 'Sign in again to change security settings');
  }
  async function requirePrivateAccount(userId: string, authTime: number) {
    requireRecent(authTime);
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.demoExpiresAt) throw new AppError('FORBIDDEN', 'Demo security settings are read-only');
    return user;
  }
  async function setPassword(userId: string, authTime: number, password: string) {
    await requirePrivateAccount(userId, authTime);
    await db.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(password) },
    });
  }
  async function setupTotp(userId: string, authTime: number) {
    const user = await requirePrivateAccount(userId, authTime);
    return credentials.setup(userId, user.email ?? user.phone ?? userId);
  }
  async function enableTotp(userId: string, authTime: number, code: string) {
    await requirePrivateAccount(userId, authTime);
    return credentials.enable(userId, code);
  }
  async function disableTotp(userId: string, authTime: number, code: string) {
    await requirePrivateAccount(userId, authTime);
    await credentials.consume(userId, code, true);
  }
  async function linkGoogle(userId: string, authTime: number, idToken: string) {
    const user = await requirePrivateAccount(userId, authTime);
    const identity = await google.verify(idToken);
    const linked = await db.identity.findUnique({
      where: { provider_subject: { provider: 'GOOGLE', subject: identity.subject } },
    });
    if (linked?.userId === userId) return;
    if (linked) throw new AppError('CONFLICT', 'Google identity belongs to another account');
    const email = identity.emailVerified && identity.email ? normalizeEmail(identity.email) : null;
    if (email) {
      const owner = await db.user.findUnique({ where: { email } });
      if (owner && owner.id !== userId)
        throw new AppError('CONFLICT', 'Email belongs to another account');
    }
    await db.$transaction(async (tx) => {
      await tx.identity.create({ data: { userId, provider: 'GOOGLE', subject: identity.subject } });
      if (email && !user.email) await tx.user.update({ where: { id: userId }, data: { email } });
    });
  }
  async function linkEmail(userId: string, authTime: number, input: string, code: string) {
    await requirePrivateAccount(userId, authTime);
    const email = normalizeEmail(input);
    await otp.verify(`email:${email}`, code);
    const owner = await db.user.findUnique({ where: { email } });
    if (owner && owner.id !== userId)
      throw new AppError('CONFLICT', 'Email belongs to another account');
    await db.user.update({ where: { id: userId }, data: { email } });
  }
  async function linkPhone(userId: string, authTime: number, input: string, code: string) {
    await requirePrivateAccount(userId, authTime);
    const phone = requirePhone(input);
    await otp.verify(phone, code);
    const owner = await db.user.findUnique({ where: { phone } });
    if (owner && owner.id !== userId)
      throw new AppError('CONFLICT', 'Phone belongs to another account');
    await db.user.update({ where: { id: userId }, data: { phone } });
  }

  async function refresh(refreshToken: string, userAgent?: string) {
    const rotated = await sessions.rotate(refreshToken, userAgent);
    const user = await db.user.findUniqueOrThrow({ where: { id: rotated.userId } });
    assertDemoAccess(user, demoEnabled);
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
    requestEmail,
    signInWithEmail,
    signInWithPassword,
    setPassword,
    setupTotp,
    enableTotp,
    disableTotp,
    linkGoogle,
    linkEmail,
    linkPhone,
    refresh,
    signOut: (refreshToken: string) => sessions.revoke(refreshToken),
    signOutEverywhere: (userId: string) => sessions.revokeAllForUser(userId),
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
