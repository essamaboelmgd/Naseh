import type { Database } from '../../lib/prisma.js';
import type { User } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { normalizeEgyptianMobile, normalizeMobile } from '../../lib/phone.js';
import { presentUser } from '../users/users.presenter.js';
import type { IdTokenVerifier } from './google.js';
import type { OtpService } from './otp.js';
import type { SessionStore } from './sessions.js';
import { defaultCategoriesCreate } from '../categories/defaults.js';
import type { TokenService } from './tokens.js';
import { assertDemoAccess } from './demo-access.js';
import { checkPassword, hashPassword, type createCredentialsService } from './credentials.js';
import type { AuthMail } from './mail.js';
import { createSignInLockout, lockoutKey } from './lockout.js';

class InvalidCredentialsError extends AppError {
  constructor() {
    super('INVALID_CREDENTIALS', 'Invalid sign-in credentials');
  }
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

interface AuthServiceDeps {
  db: Database;
  runInTransaction: <T>(work: () => Promise<T>) => Promise<T>;
  otp: OtpService;
  sessions: SessionStore;
  tokens: TokenService;
  google: IdTokenVerifier;
  credentials: ReturnType<typeof createCredentialsService>;
  mail: AuthMail;
  demoEnabled: boolean;
  waitlistMode: boolean;
}

export function createAuthService({
  db,
  runInTransaction,
  otp,
  sessions,
  tokens,
  google,
  credentials,
  mail,
  demoEnabled,
  waitlistMode,
}: AuthServiceDeps) {
  const lockout = createSignInLockout(db);
  function requirePhone(input: string) {
    const phone = normalizeMobile(input);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid mobile number', { field: 'phone' });
    return phone;
  }

  function assertOpenToNewAccounts() {
    if (waitlistMode)
      throw new AppError(
        'WAITLIST_ONLY',
        'ناصح لسه في مرحلة قايمة الانتظار. سجّل في القايمة وهنبعتلك أول ما نفتح.',
      );
  }

  async function lockSignInUser(userId: string) {
    const rows = await db.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE
    `;
    if (!rows.length) return null;
    return db.user.findUnique({ where: { id: userId } });
  }

  function assertSignInAllowed(user: User) {
    assertDemoAccess(user, demoEnabled);
    if (user.status === 'SUSPENDED')
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended');
  }

  async function runOtpSignIn<T>(work: () => Promise<T>): Promise<T> {
    const result = await runInTransaction(async () => {
      try {
        return { kind: 'value' as const, value: await work() };
      } catch (error) {
        if (
          error instanceof AppError &&
          error.code === 'OTP_INVALID' &&
          error.details?.remainingAttempts !== undefined
        ) {
          return { kind: 'invalid-otp' as const, error };
        }
        throw error;
      }
    });
    if (result.kind === 'invalid-otp') throw result.error;
    return result.value;
  }

  async function issue(
    user: User,
    userAgent: string | undefined,
    isNewUser: boolean,
    totp?: string,
    factorVerified = false,
  ) {
    assertSignInAllowed(user);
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
    if (waitlistMode && !(await db.user.findUnique({ where: { phone }, select: { id: true } })))
      assertOpenToNewAccounts();
    return { phone, ...(await otp.request(phone)) };
  }

  async function signInWithPhone(
    phoneInput: string,
    code: string,
    userAgent?: string,
    totp?: string,
  ) {
    const phone = requirePhone(phoneInput);
    return runOtpSignIn(async () => {
      let existing = await db.user.findUnique({ where: { phone } });
      if (existing) {
        existing = await lockSignInUser(existing.id);
      }
      if (!existing) assertOpenToNewAccounts();
      if (existing?.totpEnabledAt && !totp)
        throw new AppError('TOTP_REQUIRED', 'Enter your authenticator code');
      await otp.verify(
        phone,
        code,
        existing?.totpEnabledAt ? () => credentials.consume(existing.id, totp) : undefined,
      );

      const user = existing
        ? await confirmPhone(existing)
        : await db.user.create({
            data: { phone, phoneVerifiedAt: new Date(), categories: defaultCategoriesCreate() },
          });
      return issue(user, userAgent, !existing, totp, Boolean(existing?.totpEnabledAt));
    });
  }

  /**
   * A code proves the number belongs to whoever holds it now. An account that was created with
   * only a password never proved that, so its password and sessions are discarded.
   */
  async function confirmPhone(user: User) {
    if (user.phoneVerifiedAt || user.demoExpiresAt) return user;
    await sessions.revokeAllForUser(user.id);
    return db.user.update({
      where: { id: user.id },
      data: { phoneVerifiedAt: new Date(), passwordHash: null },
    });
  }

  /**
   * The email of a password account is only typed, never proven. Whoever proves it later must not
   * land in that account: it may hold someone else's money, or have been made to trap them.
   */
  function assertEmailConfirmed(user: User) {
    if (!user.emailVerifiedAt)
      throw new AppError('CONFLICT', 'This email is on an account that signs in with a password', {
        reason: 'EMAIL_NOT_CONFIRMED',
      });
  }

  /** Frees a proven email from an account that only typed it; true owners always win. */
  async function releaseUnconfirmedEmail(
    tx: Pick<Database, 'user'>,
    email: string,
    userId: string,
  ) {
    const owner = await tx.user.findUnique({ where: { email } });
    if (!owner || owner.id === userId) return;
    if (owner.emailVerifiedAt) throw new AppError('CONFLICT', 'Email belongs to another account');
    await tx.user.update({ where: { id: owner.id }, data: { email: null } });
  }

  async function registerWithPassword(
    input: { phone: string; email: string; password: string },
    userAgent?: string,
  ) {
    const { email, password } = input;
    const phone = normalizeEgyptianMobile(input.phone);
    if (!phone)
      throw new AppError('VALIDATION_FAILED', 'Enter an Egyptian mobile number', {
        field: 'phone',
      });
    assertOpenToNewAccounts();
    if (otp.smsEnabled)
      throw new AppError('FORBIDDEN', 'Verify your number with a code to create an account', {
        reason: 'PHONE_OTP_REQUIRED',
      });
    const key = `signup:${lockoutKey(phone)}`;
    await lockout.assertOpen(key);
    const passwordHash = await hashPassword(password);
    const taken = async () => {
      await lockout.recordFailure(key);
      return new AppError('CONFLICT', 'These details cannot be used to create an account', {
        reason: 'ACCOUNT_EXISTS',
      });
    };
    try {
      return await runInTransaction(async () => {
        if (
          await db.user.findFirst({ where: { OR: [{ phone }, { email }] }, select: { id: true } })
        )
          throw new AppError('CONFLICT', 'taken');
        const user = await db.user.create({
          data: { phone, email, passwordHash, categories: defaultCategoriesCreate() },
        });
        return issue(user, userAgent, true);
      });
    } catch (error) {
      if (isUniqueViolation(error) || (error instanceof AppError && error.message === 'taken'))
        throw await taken();
      throw error;
    }
  }

  async function signInWithGoogle(idToken: string, userAgent?: string, totp?: string) {
    const identity = await google.verify(idToken);
    const attempt = () => signInWithVerifiedGoogle(identity, userAgent, totp);
    try {
      return await attempt();
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return attempt();
    }
  }

  async function signInWithVerifiedGoogle(
    identity: Awaited<ReturnType<IdTokenVerifier['verify']>>,
    userAgent?: string,
    totp?: string,
  ) {
    return runInTransaction(async () => {
      const linked = await db.identity.findUnique({
        where: { provider_subject: { provider: 'GOOGLE', subject: identity.subject } },
        include: { user: true },
      });
      if (linked) {
        const user = await lockSignInUser(linked.user.id);
        if (!user) throw new AppError('UNAUTHENTICATED', 'Google account is unavailable');
        return issue(user, userAgent, false, totp);
      }

      const email = identity.emailVerified ? identity.email : null;
      let byEmail = email ? await db.user.findUnique({ where: { email } }) : null;
      if (byEmail) byEmail = await lockSignInUser(byEmail.id);
      if (byEmail) assertEmailConfirmed(byEmail);
      else assertOpenToNewAccounts();
      const user =
        byEmail ??
        (await db.user.create({
          data: {
            email,
            emailVerifiedAt: email ? new Date() : null,
            name: identity.name,
            categories: defaultCategoriesCreate(),
          },
        }));

      const session = await issue(user, userAgent, !byEmail, totp);
      await db.identity.create({
        data: { userId: user.id, provider: 'GOOGLE', subject: identity.subject },
      });
      return session;
    });
  }

  const normalizeEmail = (email: string) => email.trim().toLowerCase();
  async function requestEmail(emailInput: string) {
    const email = normalizeEmail(emailInput);
    const account = await db.user.findUnique({ where: { email }, select: { status: true } });
    if (!account) assertOpenToNewAccounts();
    const send =
      account?.status === 'SUSPENDED'
        ? () => Promise.resolve()
        : (code: string) => mail.sendCode(email, code);
    const result = await otp.requestFor(`email:${email}`, send);
    return { expiresInSeconds: result.expiresInSeconds, resendInSeconds: result.resendInSeconds };
  }
  async function signInWithEmail(
    emailInput: string,
    code: string,
    userAgent?: string,
    totp?: string,
  ) {
    const email = normalizeEmail(emailInput);
    return runOtpSignIn(async () => {
      let existing = await db.user.findUnique({ where: { email } });
      if (existing) existing = await lockSignInUser(existing.id);
      if (!existing) assertOpenToNewAccounts();
      if (existing?.totpEnabledAt && !totp)
        throw new AppError('TOTP_REQUIRED', 'Enter your authenticator code');
      await otp.verify(
        `email:${email}`,
        code,
        existing?.totpEnabledAt ? () => credentials.consume(existing.id, totp) : undefined,
      );
      if (existing) assertEmailConfirmed(existing);
      const user =
        existing ??
        (await db.user.create({
          data: { email, emailVerifiedAt: new Date(), categories: defaultCategoriesCreate() },
        }));
      return issue(user, userAgent, !existing, totp, Boolean(existing?.totpEnabledAt));
    });
  }
  async function signInWithPassword(
    identifier: string,
    password: string,
    userAgent?: string,
    totp?: string,
  ) {
    const email = identifier.includes('@') ? normalizeEmail(identifier) : null;
    const phone = email ? null : normalizeMobile(identifier);
    const key = lockoutKey(identifier);
    await lockout.assertOpen(key);
    let session: Awaited<ReturnType<typeof issue>>;
    try {
      session = await runInTransaction(async () => {
        const user = email
          ? await db.user.findUnique({ where: { email } })
          : phone
            ? await db.user.findUnique({ where: { phone } })
            : null;
        if (!(await checkPassword(password, user?.passwordHash ?? null)) || !user)
          throw new InvalidCredentialsError();
        const current = await lockSignInUser(user.id);
        if (
          !current ||
          (current.passwordHash !== user.passwordHash &&
            !(await checkPassword(password, current.passwordHash)))
        )
          throw new InvalidCredentialsError();
        return issue(current, userAgent, false, totp);
      });
    } catch (error) {
      if (error instanceof InvalidCredentialsError) await lockout.recordFailure(key);
      throw error;
    }
    await lockout.clear(key);
    return session;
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
    await db.$transaction(async (tx) => {
      if (email) await releaseUnconfirmedEmail(tx, email, userId);
      await tx.identity.create({ data: { userId, provider: 'GOOGLE', subject: identity.subject } });
      if (email && (!user.email || user.email === email))
        await tx.user.update({
          where: { id: userId },
          data: { email, emailVerifiedAt: new Date() },
        });
    });
  }
  async function linkEmail(userId: string, authTime: number, input: string, code: string) {
    await requirePrivateAccount(userId, authTime);
    const email = normalizeEmail(input);
    await otp.verify(`email:${email}`, code);
    await db.$transaction(async (tx) => {
      await releaseUnconfirmedEmail(tx, email, userId);
      await tx.user.update({
        where: { id: userId },
        data: { email, emailVerifiedAt: new Date() },
      });
    });
  }
  async function linkPhone(userId: string, authTime: number, input: string, code: string) {
    await requirePrivateAccount(userId, authTime);
    const phone = requirePhone(input);
    await otp.verify(phone, code);
    const owner = await db.user.findUnique({ where: { phone } });
    if (owner && owner.id !== userId) {
      if (owner.phoneVerifiedAt) throw new AppError('CONFLICT', 'Phone belongs to another account');
      await db.user.update({ where: { id: owner.id }, data: { phone: null } });
      await sessions.revokeAllForUser(owner.id);
    }
    await db.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: new Date() } });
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
    providers: () => ({
      phone: otp.phoneEnabled,
      phoneSignUp: otp.smsEnabled ? ('otp' as const) : ('password' as const),
      email: mail.enabled,
      password: true,
      google: google.enabled,
      apple: false,
    }),
    requestCode,
    signInWithPhone,
    signInWithGoogle,
    requestEmail,
    signInWithEmail,
    signInWithPassword,
    registerWithPassword,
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
