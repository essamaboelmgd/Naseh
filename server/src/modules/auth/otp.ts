import type { Database } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hmac, numericCode, safeEqual } from '../../lib/crypto.js';
import { HOUR, MINUTE, addMs } from '../../lib/time.js';
import type { SmsSender } from './sms.js';
import { assertDemoAccess } from './demo-access.js';

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * MINUTE;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = MINUTE;
export const OTP_HOURLY_LIMIT = 5;

interface OtpOptions {
  db: Database;
  sms: SmsSender;
  pepper: string;
  fixedCode?: string | undefined;
  demoCode?: string | undefined;
}

export function createOtpService({ db, sms, pepper, fixedCode, demoCode }: OtpOptions) {
  const hashCode = (phone: string, code: string) => hmac(pepper, `${phone}:${code}`);

  /** Checks the limits and records the challenge under one per-phone lock, so concurrent requests cannot both pass. */
  async function reserveChallenge(phone: string, code: string) {
    return db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 0))`;
      const now = new Date();
      const recent = await tx.otpChallenge.findMany({
        where: { phone, createdAt: { gt: addMs(now, -HOUR) } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });

      const last = recent[0];
      if (last && now.getTime() - last.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (now.getTime() - last.createdAt.getTime())) / 1000,
        );
        throw new AppError('RATE_LIMITED', 'A code was just sent. Wait before requesting another', {
          retryAfterSeconds: retryAfter,
          codeSent: true,
          phone,
        });
      }
      if (recent.length >= OTP_HOURLY_LIMIT) {
        throw new AppError('RATE_LIMITED', 'Too many codes requested for this number', {
          retryAfterSeconds: 3600,
        });
      }
      return tx.otpChallenge.create({
        data: { phone, codeHash: hashCode(phone, code), expiresAt: addMs(now, OTP_TTL_MS) },
      });
    });
  }

  async function requestFor(
    phone: string,
    send: (code: string) => Promise<void>,
    codeOverride?: string,
  ) {
    const code = codeOverride ?? fixedCode ?? numericCode(OTP_LENGTH);
    const challenge = await reserveChallenge(phone, code);
    try {
      await send(code);
    } catch (error) {
      await db.otpChallenge.delete({ where: { id: challenge.id } });
      throw error;
    }

    return {
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendInSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    };
  }

  async function request(phone: string) {
    const user = await db.user.findUnique({
      where: { phone },
      select: { demoExpiresAt: true, role: true, status: true },
    });
    if (user?.demoExpiresAt) {
      assertDemoAccess(user, Boolean(demoCode));
      if (user.status !== 'ACTIVE') throw new AppError('ACCOUNT_SUSPENDED', 'Account suspended');
      return requestFor(phone, () => Promise.resolve(), demoCode);
    }
    if (user?.status === 'SUSPENDED') return requestFor(phone, () => Promise.resolve());
    return requestFor(phone, (code) =>
      sms.send(phone, `كود الدخول لناصح: ${code}\nمتديش الكود ده لأي حد.`),
    );
  }

  async function verify(phone: string, code: string, beforeConsume?: () => Promise<unknown>) {
    const challenge = await db.otpChallenge.findFirst({
      where: { phone, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!challenge || challenge.expiresAt <= new Date()) {
      throw new AppError('OTP_EXPIRED', 'The code expired. Request a new one');
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AppError('OTP_LOCKED', 'Too many wrong attempts. Request a new code');
    }

    if (!safeEqual(challenge.codeHash, hashCode(phone, code))) {
      const updated = await db.otpChallenge.updateMany({
        where: { id: challenge.id, consumedAt: null, attempts: { lt: OTP_MAX_ATTEMPTS } },
        data: { attempts: { increment: 1 } },
      });
      if (!updated.count)
        throw new AppError('OTP_LOCKED', 'Too many wrong attempts. Request a new code');
      throw new AppError('OTP_INVALID', 'Wrong code', {
        remainingAttempts: Math.max(0, OTP_MAX_ATTEMPTS - challenge.attempts - 1),
      });
    }

    await beforeConsume?.();
    const consumed = await db.otpChallenge.updateMany({
      where: {
        id: challenge.id,
        consumedAt: null,
        attempts: { lt: OTP_MAX_ATTEMPTS },
        expiresAt: { gt: new Date() },
      },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) throw new AppError('OTP_EXPIRED', 'The code was already used');
  }

  return {
    request,
    requestFor,
    verify,
    smsEnabled: sms.enabled,
    phoneEnabled: sms.enabled || Boolean(demoCode),
  };
}

export type OtpService = ReturnType<typeof createOtpService>;
