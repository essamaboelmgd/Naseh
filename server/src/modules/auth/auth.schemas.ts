import { z } from 'zod';
import { userSchema } from '../users/users.presenter.js';

export const phoneBody = z.object({ phone: z.string().min(6).max(20) });
export const factorCode = z.string().regex(/^(?:\d{6}|[a-fA-F0-9]{16})$/);

export const verifyBody = phoneBody.extend({
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
  totp: factorCode.optional(),
});

export const googleBody = z.object({ idToken: z.string().min(20), totp: factorCode.optional() });
export const emailBody = z.object({ email: z.email().max(254) });
export const emailVerifyBody = emailBody.extend({
  code: z.string().regex(/^\d{6}$/),
  totp: factorCode.optional(),
});
export const passwordLoginBody = z.object({
  identifier: z.string().min(6).max(254),
  password: z.string().min(1).max(128),
  totp: factorCode.optional(),
});
export const passwordRegisterBody = phoneBody.extend({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(10).max(128),
});
export const passwordSetBody = z.object({ password: z.string().min(10).max(128) });
export const factorBody = z.object({ code: factorCode });
export const emailRequested = z.object({
  expiresInSeconds: z.number().int(),
  resendInSeconds: z.number().int(),
});
export const totpSetup = z.object({ secret: z.string(), uri: z.string() });
export const totpRecovery = z.object({ recoveryCodes: z.array(z.string()) });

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
  .object({
    phone: z.boolean(),
    phoneSignUp: z
      .enum(['otp', 'password'])
      .describe(
        'How a new phone account is created: otp verifies the number by SMS code first; password allows phone and password only while SMS delivery is off',
      ),
    email: z.boolean(),
    password: z.boolean(),
    google: z.boolean(),
    apple: z.boolean(),
  })
  .meta({ id: 'AuthProviders' });
