import { Prisma } from '../../generated/prisma/client.js';
import type { Database } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { normalizeMobile } from '../../lib/phone.js';
import { MINUTE, addMs } from '../../lib/time.js';

export const SIGN_IN_MAX_FAILURES = 5;
export const SIGN_IN_LOCK_MS = 15 * MINUTE;

/** The same account maps to one key whatever way it is written, and unknown accounts get one too. */
export function lockoutKey(identifier: string) {
  const text = identifier.trim();
  if (text.includes('@')) return `email:${text.toLowerCase()}`;
  return normalizeMobile(text) ?? `raw:${text.toLowerCase()}`;
}

function locked(until: Date, now: Date) {
  return new AppError('SIGN_IN_LOCKED', 'Too many failed sign-in attempts. Try again later', {
    retryAfterSeconds: Math.max(1, Math.ceil((until.getTime() - now.getTime()) / 1000)),
  });
}

/** Failed password attempts per identifier, shared across processes and addresses. */
export function createSignInLockout(db: Database) {
  async function assertOpen(key: string) {
    const row = await db.signInLockout.findUnique({ where: { identifier: key } });
    const now = new Date();
    if (row?.lockedUntil && row.lockedUntil > now) throw locked(row.lockedUntil, now);
  }

  /** Records one failure atomically; attempts beyond the allowance are reported as locked. */
  async function recordFailure(key: string) {
    const now = new Date();
    const lockUntil = addMs(now, SIGN_IN_LOCK_MS);
    const rows = await db.$queryRaw<Array<{ failures: number; lockedUntil: Date | null }>>(
      Prisma.sql`
        INSERT INTO "SignInLockout" ("identifier", "failures", "lockedUntil", "updatedAt")
        VALUES (${key}, 1, NULL, ${now})
        ON CONFLICT ("identifier") DO UPDATE SET
          "failures" = CASE
            WHEN "SignInLockout"."lockedUntil" IS NOT NULL AND "SignInLockout"."lockedUntil" <= ${now}
              THEN 1
            ELSE "SignInLockout"."failures" + 1
          END,
          "lockedUntil" = CASE
            WHEN "SignInLockout"."lockedUntil" IS NOT NULL AND "SignInLockout"."lockedUntil" > ${now}
              THEN "SignInLockout"."lockedUntil"
            WHEN (CASE
              WHEN "SignInLockout"."lockedUntil" IS NOT NULL THEN 1
              ELSE "SignInLockout"."failures" + 1
            END) >= ${SIGN_IN_MAX_FAILURES}
              THEN ${lockUntil}
            ELSE NULL
          END,
          "updatedAt" = ${now}
        RETURNING "failures", "lockedUntil"
      `,
    );
    const row = rows[0];
    if (row && row.failures > SIGN_IN_MAX_FAILURES && row.lockedUntil)
      throw locked(row.lockedUntil, now);
  }

  async function clear(key: string) {
    await db.signInLockout.deleteMany({ where: { identifier: key } });
  }

  return { assertOpen, recordFailure, clear };
}

export type SignInLockout = ReturnType<typeof createSignInLockout>;
