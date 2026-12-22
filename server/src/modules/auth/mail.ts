import nodemailer from 'nodemailer';
import type { Env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';

export function createAuthMail(env: Env) {
  const configured = Boolean(env.SMTP_HOST && env.SMTP_FROM);
  const transport = configured
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        requireTLS: env.SMTP_PORT !== 465,
        ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
      })
    : null;
  return {
    enabled: configured,
    async sendCode(email: string, code: string) {
      if (!transport) throw new AppError('PROVIDER_DISABLED', 'Email sign-in is not configured');
      try {
        await transport.sendMail({
          from: env.SMTP_FROM,
          to: email,
          subject: 'Naseh sign-in code',
          text: `كود الدخول لناصح: ${code}\nمتديش الكود ده لأي حد.`,
        });
      } catch {
        throw new AppError('PROVIDER_DISABLED', 'Email delivery is unavailable');
      }
    },
  };
}
