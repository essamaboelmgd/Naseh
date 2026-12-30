import { z } from 'zod';

const secret = z.string().min(32, 'must be at least 32 characters');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url(),
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    JWT_SECRET: secret,
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    GEMINI_API_KEY: z
      .string()
      .trim()
      .min(1)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    GEMINI_MODEL: z
      .string()
      .regex(/^[a-zA-Z0-9._-]+$/)
      .default('gemini-3.5-flash-lite'),
    AI_CHAT_PROVIDERS: z.string().default('groq,gemini'),
    AI_VOICE_PROVIDERS: z.string().default('groq,gemini'),
    AI_RECEIPT_PROVIDERS: z.string().default('gemini,groq'),
    GROQ_API_KEY: z
      .string()
      .trim()
      .min(1)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    /** Licensed closing prices of the Egyptian Exchange. Without it the public feed is used. */
    EODHD_API_KEY: z
      .string()
      .trim()
      .min(1)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    GROQ_TRANSCRIBE_MODEL: z
      .string()
      .regex(/^[a-zA-Z0-9._-]+$/)
      .default('whisper-large-v3-turbo'),
    GROQ_CHAT_MODEL: z
      .string()
      .regex(/^[a-zA-Z0-9._/-]+$/)
      .default('openai/gpt-oss-120b'),
    GROQ_VISION_MODEL: z
      .string()
      .regex(/^[a-zA-Z0-9._/-]*$/)
      .default('qwen/qwen3.8-27b'),
    TELEGRAM_BOT_TOKEN: z.string().trim().default(''),
    TELEGRAM_WEBHOOK_SECRET: z.string().trim().default(''),
    TELEGRAM_BOT_USERNAME: z.string().trim().default(''),
    WEB_PUSH_PUBLIC_KEY: z.string().trim().default(''),
    WEB_PUSH_PRIVATE_KEY: z.string().trim().default(''),
    WEB_PUSH_SUBJECT: z.string().trim().default(''),
    FCM_PROJECT_ID: z
      .string()
      .trim()
      .regex(/^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$/)
      .or(z.literal(''))
      .default(''),
    OTP_PEPPER: secret,
    OTP_FIXED_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    DEMO_OTP_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    TOTP_ENCRYPTION_KEY: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/)
      .or(z.literal(''))
      .default(''),
    SMTP_HOST: z.string().trim().default(''),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_USER: z.string().trim().default(''),
    SMTP_PASSWORD: z.string().default(''),
    SMTP_FROM: z.string().trim().default(''),
    SMS_PROVIDER: z.enum(['none', 'log']).default('none'),
    WIQA_MODE: z.enum(['off', 'monitor', 'block']).default('monitor'),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('strict'),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(60),
    WAITLIST_MODE: z.stringbool().default(false),
    STOCKS_ENABLED: z.stringbool().default(false),
    GOOGLE_CLIENT_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      ),
  })
  .refine(
    (env) => {
      const values = [env.WEB_PUSH_PUBLIC_KEY, env.WEB_PUSH_PRIVATE_KEY, env.WEB_PUSH_SUBJECT];
      return (
        values.every((value) => !value) ||
        (/^[A-Za-z0-9_-]{87}$/.test(env.WEB_PUSH_PUBLIC_KEY) &&
          /^[A-Za-z0-9_-]{43}$/.test(env.WEB_PUSH_PRIVATE_KEY) &&
          /^(mailto:[^\s@]+@[^\s@]+\.[^\s@]+|https:\/\/[^\s]+)$/.test(env.WEB_PUSH_SUBJECT))
      );
    },
    {
      error: 'Set valid web push keys and subject together or leave them empty',
      path: ['WEB_PUSH_PUBLIC_KEY'],
    },
  )
  .refine(
    (env) => {
      const values = [
        env.TELEGRAM_BOT_TOKEN,
        env.TELEGRAM_WEBHOOK_SECRET,
        env.TELEGRAM_BOT_USERNAME,
      ];
      return (
        values.every((value) => !value) ||
        (/^\d+:[A-Za-z0-9_-]+$/.test(env.TELEGRAM_BOT_TOKEN) &&
          /^[A-Za-z0-9_-]{32,256}$/.test(env.TELEGRAM_WEBHOOK_SECRET) &&
          /^[A-Za-z0-9_]{5,32}$/.test(env.TELEGRAM_BOT_USERNAME))
      );
    },
    {
      error: 'Set all Telegram settings to valid values or leave all empty',
      path: ['TELEGRAM_BOT_TOKEN'],
    },
  )
  .refine((env) => !(env.NODE_ENV === 'production' && env.OTP_FIXED_CODE), {
    error: 'OTP_FIXED_CODE must not be set in production',
    path: ['OTP_FIXED_CODE'],
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.SMS_PROVIDER === 'log'), {
    error: 'SMS_PROVIDER=log must not be used in production',
    path: ['SMS_PROVIDER'],
  })
  .refine((env) => env.COOKIE_SAME_SITE !== 'none' || env.NODE_ENV === 'production', {
    error: 'COOKIE_SAME_SITE=none needs HTTPS, so only production may use it',
    path: ['COOKIE_SAME_SITE'],
  });

export type Env = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment:\n${issues.join('\n')}`);
  }
  return result.data;
}
