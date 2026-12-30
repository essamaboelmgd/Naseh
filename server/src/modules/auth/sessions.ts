import { randomUUID } from 'node:crypto';
import type { Database } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { randomToken, sha256 } from '../../lib/crypto.js';
import { addMs } from '../../lib/time.js';
import { normalizeIp } from '../blocks/blocks.service.js';

export interface SessionContext {
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export function createSessionStore(db: Database, refreshTokenTtlMs: number) {
  async function create(
    userId: string,
    context: SessionContext,
    familyId: string = randomUUID(),
    authenticatedAt = new Date(),
  ) {
    const refreshToken = randomToken();
    await db.session.create({
      data: {
        userId,
        familyId,
        authenticatedAt,
        tokenHash: sha256(refreshToken),
        userAgent: context.userAgent?.slice(0, 255) ?? null,
        ip: normalizeIp(context.ip),
        expiresAt: addMs(new Date(), refreshTokenTtlMs),
      },
    });
    return refreshToken;
  }

  async function revokeFamily(familyId: string) {
    await db.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async function rotate(refreshToken: string, context: SessionContext) {
    const session = await db.session.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (!session) throw new AppError('UNAUTHENTICATED', 'Unknown refresh token');

    if (session.revokedAt || session.replacedAt) {
      await revokeFamily(session.familyId);
      throw new AppError('UNAUTHENTICATED', 'Refresh token was already used');
    }
    if (session.expiresAt <= new Date())
      throw new AppError('UNAUTHENTICATED', 'Refresh token expired');

    const claimed = await db.session.updateMany({
      where: { id: session.id, replacedAt: null },
      data: { replacedAt: new Date() },
    });
    if (claimed.count === 0) {
      await revokeFamily(session.familyId);
      throw new AppError('UNAUTHENTICATED', 'Refresh token was already used');
    }

    return {
      userId: session.userId,
      authenticatedAt: session.authenticatedAt,
      refreshToken: await create(
        session.userId,
        context,
        session.familyId,
        session.authenticatedAt,
      ),
    };
  }

  async function revoke(refreshToken: string) {
    const session = await db.session.findUnique({ where: { tokenHash: sha256(refreshToken) } });
    if (session) await revokeFamily(session.familyId);
  }

  async function revokeAllForUser(userId: string) {
    await db.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async function findUserForRefreshToken(refreshToken: string) {
    const session = await db.session.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      select: { user: { select: { id: true, phone: true, email: true, status: true } } },
    });
    return session?.user ?? null;
  }

  return { create, rotate, revoke, revokeAllForUser, findUserForRefreshToken };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
