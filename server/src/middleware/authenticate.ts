import type { RequestHandler } from 'express';
import type { Database } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { MINUTE } from '../lib/time.js';
import type { TokenService } from '../modules/auth/tokens.js';
import { assertDemoAccess } from '../modules/auth/demo-access.js';

const LAST_SEEN_RESOLUTION = 5 * MINUTE;

const bearerToken = (header: string | undefined): string | null =>
  header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() || null : null;

export function createAuthGuards(db: Database, tokens: TokenService, demoEnabled = false) {
  async function resolve(token: string) {
    const claims = await tokens.verifyAccessToken(token);
    const user = await db.user.findUnique({
      where: { id: claims.userId },
      select: { id: true, role: true, status: true, lastSeenAt: true, demoExpiresAt: true },
    });
    if (!user) throw new AppError('UNAUTHENTICATED', 'Session is no longer valid');
    assertDemoAccess(user, demoEnabled);
    if (user.status === 'SUSPENDED')
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended');

    const now = new Date();
    if (!user.lastSeenAt || now.getTime() - user.lastSeenAt.getTime() > LAST_SEEN_RESOLUTION) {
      await db.user.update({ where: { id: user.id }, data: { lastSeenAt: now } });
    }
    return {
      userId: user.id,
      role: user.role,
      authTime: claims.authTime ?? 0,
      currency: claims.currency,
      currencyRevision: claims.currencyRevision,
      isDemo: Boolean(user.demoExpiresAt),
    };
  }

  const authenticate: RequestHandler = async (req, res, next) => {
    const token = bearerToken(req.headers.authorization);
    if (!token) throw new AppError('UNAUTHENTICATED', 'Missing access token');
    res.locals.auth = await resolve(token);
    next();
  };

  /** Public routes treat a stale or invalid token as no token, so an old
   * session on the device never blocks signing in again. */
  const optionalAuthenticate: RequestHandler = async (req, res, next) => {
    const token = bearerToken(req.headers.authorization);
    if (token) {
      try {
        res.locals.auth = await resolve(token);
      } catch (error) {
        if (!(error instanceof AppError) || error.code !== 'UNAUTHENTICATED') throw error;
      }
    }
    next();
  };

  const requireAdmin: RequestHandler = (_req, res, next) => {
    const auth = res.locals.auth as { role?: string } | undefined;
    if (auth?.role !== 'ADMIN') throw new AppError('FORBIDDEN', 'Admins only');
    next();
  };

  return { authenticate, optionalAuthenticate, requireAdmin };
}
