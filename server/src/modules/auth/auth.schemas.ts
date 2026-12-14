import { z } from 'zod';
import { userSchema } from '../users/users.presenter.js';

export const phoneBody = z.object({ phone: z.string().min(6).max(20) });

export const verifyBody = phoneBody.extend({
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
});

export const googleBody = z.object({ idToken: z.string().min(20) });

export const refreshBody = z.object({ refreshToken: z.string().min(20).optional() });

export const otpRequested = z
  .object({
    phone: z.string(),
    expiresInSeconds: z.number().int(),
    resendInSeconds: z.number().int(),
  })
  .meta({ id: 'OtpRequested' });

export const authSession = z
  .object({
    accessToken: z.string(),
    accessTokenExpiresIn: z.number().int(),
    refreshToken: z
      .string()
      .optional()
      .describe('Omitted for web clients; sent as an httpOnly cookie instead'),
    isNewUser: z.boolean(),
    user: userSchema,
  })
  .meta({ id: 'AuthSession' });

export const providersSchema = z
  .object({ phone: z.boolean(), google: z.boolean(), apple: z.boolean() })
  .meta({ id: 'AuthProviders' });
