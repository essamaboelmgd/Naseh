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
    OTP_PEPPER: secret,
    OTP_FIXED_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    SMS_PROVIDER: z.enum(['none', 'log']).default('none'),
    WIQA_MODE: z.enum(['off', 'monitor', 'block']).default('monitor'),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('strict'),
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(60),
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
  .refine((env) => !(env.NODE_ENV === 'production' && env.OTP_FIXED_CODE), {
    error: 'OTP_FIXED_CODE must not be set in production',
    path: ['OTP_FIXED_CODE'],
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
