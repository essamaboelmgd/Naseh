import { randomUUID } from 'node:crypto';
import type { Database } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { randomToken, sha256 } from '../../lib/crypto.js';
import { addMs } from '../../lib/time.js';

export function createSessionStore(db: Database, refreshTokenTtlMs: number) {
  async function create(
    userId: string,
    userAgent: string | undefined,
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
        userAgent: userAgent?.slice(0, 255) ?? null,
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

  async function rotate(refreshToken: string, userAgent: string | undefined) {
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
        userAgent,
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

  return { create, rotate, revoke, revokeAllForUser };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
