import type { Database } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { hmac, numericCode, safeEqual } from '../../lib/crypto.js';
import { HOUR, MINUTE, addMs } from '../../lib/time.js';
import type { SmsSender } from './sms.js';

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
}

export function createOtpService({ db, sms, pepper, fixedCode }: OtpOptions) {
  const hashCode = (phone: string, code: string) => hmac(pepper, `${phone}:${code}`);

  async function request(phone: string) {
    const now = new Date();
    const recent = await db.otpChallenge.findMany({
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

    const code = fixedCode ?? numericCode(OTP_LENGTH);
    await db.otpChallenge.create({
      data: { phone, codeHash: hashCode(phone, code), expiresAt: addMs(now, OTP_TTL_MS) },
    });
    await sms.send(phone, `كود الدخول لناصح: ${code}\nمتديش الكود ده لأي حد.`);

    return {
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendInSeconds: OTP_RESEND_COOLDOWN_MS / 1000,
    };
  }

  async function verify(phone: string, code: string) {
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
      const { attempts } = await db.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError('OTP_INVALID', 'Wrong code', {
        remainingAttempts: Math.max(0, OTP_MAX_ATTEMPTS - attempts),
      });
    }

    const consumed = await db.otpChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) throw new AppError('OTP_EXPIRED', 'The code was already used');
  }

  return { request, verify };
}

export type OtpService = ReturnType<typeof createOtpService>;
