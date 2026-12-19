import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { AppError } from '../../lib/errors.js';
import { sha256 } from '../../lib/crypto.js';
import type { Database } from '../../lib/prisma.js';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32(bytes: Buffer) {
  let value = 0;
  let bits = 0;
  let result = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      result += alphabet.charAt((value >>> bits) & 31);
    }
    value &= (1 << bits) - 1;
  }
  if (bits) result += alphabet.charAt((value << (5 - bits)) & 31);
  return result;
}

function decodeBase32(text: string) {
  let value = 0;
  let bits = 0;
  const bytes: number[] = [];
  for (const char of text) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) throw new Error('Invalid base32');
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >>> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return Buffer.from(bytes);
}

let activeDerivations = 0;
async function derive(password: string, salt: Buffer) {
  if (activeDerivations >= 2) throw new AppError('RATE_LIMITED', 'Try again shortly');
  activeDerivations++;
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      scrypt(
        password,
        salt,
        64,
        { N: 65536, r: 8, p: 2, maxmem: 128 * 1024 * 1024 },
        (err, key) => {
          if (err) reject(err);
          else resolve(key);
        },
      );
    });
  } finally {
    activeDerivations--;
  }
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${(await derive(password, salt)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string | null) {
  const parts = stored?.split('$');
  const valid =
    parts?.[0] === 'scrypt' &&
    /^[a-f0-9]{32}$/.test(parts[1] ?? '') &&
    /^[a-f0-9]{128}$/.test(parts[2] ?? '');
  const salt = Buffer.from(valid ? (parts[1] ?? '') : '00'.repeat(16), 'hex');
  const expected = Buffer.from(valid ? (parts[2] ?? '') : '00'.repeat(64), 'hex');
  return timingSafeEqual(await derive(password, salt), expected) && valid;
}

export function totpAt(secret: string, step: bigint) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(step);
  const digest = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = (digest.at(-1) ?? 0) & 15;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, '0');
}

function matchingStep(secret: string, code: string, now: number) {
  if (!/^\d{6}$/.test(code)) return null;
  const step = BigInt(Math.floor(now / 30_000));
  for (const candidate of [step, step - 1n, step + 1n]) {
    const expected = Buffer.from(totpAt(secret, candidate));
    if (timingSafeEqual(expected, Buffer.from(code))) return candidate;
  }
  return null;
}

export function createCredentialsService(db: Database, encryptionKey: string) {
  function key() {
    if (!encryptionKey) throw new AppError('PROVIDER_DISABLED', 'Authenticator is not configured');
    return Buffer.from(encryptionKey, 'hex');
  }
  function encrypt(secret: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key(), iv);
    const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
  }
  function decrypt(value: string) {
    const data = Buffer.from(value, 'base64url');
    const cipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12));
    cipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString('utf8');
  }
  async function setup(userId: string, label: string) {
    const secret = base32(randomBytes(20));
    const encrypted = encrypt(secret);
    const updated = await db.user.updateMany({
      where: { id: userId, totpEnabledAt: null },
      data: { totpSecret: encrypted, totpLastStep: null },
    });
    if (!updated.count) throw new AppError('CONFLICT', 'Authenticator is already enabled');
    const uri = `otpauth://totp/${encodeURIComponent('Naseh:' + label)}?secret=${secret}&issuer=Naseh`;
    return { secret, uri };
  }
  async function enable(userId: string, code: string) {
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (!user.totpSecret || user.totpEnabledAt)
        throw new AppError('CONFLICT', 'Authenticator setup is unavailable');
      const step = matchingStep(decrypt(user.totpSecret), code, Date.now());
      if (step === null) throw new AppError('OTP_INVALID', 'Invalid authenticator code');
      const recoveryCodes = Array.from({ length: 10 }, () => randomBytes(8).toString('hex'));
      await tx.user.update({
        where: { id: userId },
        data: {
          totpEnabledAt: new Date(),
          totpLastStep: step,
          totpRecoveryHashes: recoveryCodes.map(sha256),
        },
      });
      return { recoveryCodes };
    });
  }
  async function consume(userId: string, code: string | undefined, disable = false) {
    if (!code) throw new AppError('TOTP_REQUIRED', 'Enter your authenticator code');
    return db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      if (!user.totpEnabledAt || !user.totpSecret)
        throw new AppError('CONFLICT', 'Authenticator is not enabled');
      const step = matchingStep(decrypt(user.totpSecret), code, Date.now());
      const hashes = Array.isArray(user.totpRecoveryHashes)
        ? user.totpRecoveryHashes.filter((v): v is string => typeof v === 'string')
        : [];
      const recovery = /^[a-f0-9]{16}$/i.test(code) ? sha256(code.toLowerCase()) : '';
      const validRecovery = Boolean(recovery && hashes.includes(recovery));
      if (
        !validRecovery &&
        (step === null || (user.totpLastStep !== null && step <= user.totpLastStep))
      )
        throw new AppError('OTP_INVALID', 'Invalid or already used authenticator code');
      await tx.user.update({
        where: { id: userId },
        data: disable
          ? { totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpRecoveryHashes: [] }
          : {
              ...(step === null ? {} : { totpLastStep: step }),
              ...(validRecovery
                ? { totpRecoveryHashes: hashes.filter((hash) => hash !== recovery) }
                : {}),
            },
      });
    });
  }
  return { setup, enable, consume };
}
