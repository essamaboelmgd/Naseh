import { z } from 'zod';
import { userSchema } from '../users/users.presenter.js';
import { campaignTag } from '../waitlist/waitlist.schemas.js';

const referrerHost = z
  .string()
  .max(2000)
  .optional()
  .transform((input) => {
    const value = input?.replace(/\p{C}/gu, '').trim();
    if (!value) return undefined;
    if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) return undefined;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return url.hostname.replace(/\.$/, '').toLowerCase().slice(0, 100) || undefined;
    } catch {
      return undefined;
    }
  });

export const signupAttribution = z
  .object({
    utmSource: campaignTag,
    utmMedium: campaignTag,
    utmCampaign: campaignTag,
    utmContent: campaignTag,
    referrer: referrerHost,
    client: z.enum(['web', 'android', 'ios']).optional(),
  })
  .meta({ id: 'SignupAttribution' });

export type SignupAttribution = z.output<typeof signupAttribution>;

export const phoneBody = z.object({ phone: z.string().min(6).max(20) });
export const factorCode = z.string().regex(/^(?:\d{6}|[a-fA-F0-9]{16})$/);

export const verifyBody = phoneBody.extend({
  code: z.string().regex(/^\d{6}$/, 'Code must be 6 digits'),
  totp: factorCode.optional(),
  attribution: signupAttribution.optional(),
}).meta({ id: 'VerifyPhone' });

export const googleBody = z.object({ idToken: z.string().min(20), totp: factorCode.optional() });
export const googleSignInBody = googleBody
  .extend({ attribution: signupAttribution.optional() })
  .meta({ id: 'GoogleSignIn' });
export const emailBody = z.object({ email: z.email().max(254) });
export const emailVerifyBody = emailBody.extend({
  code: z.string().regex(/^\d{6}$/),
  totp: factorCode.optional(),
  attribution: signupAttribution.optional(),
}).meta({ id: 'VerifyEmail' });
export const passwordLoginBody = z.object({
  identifier: z.string().min(6).max(254),
  password: z.string().min(1).max(128),
  totp: factorCode.optional(),
});
export const passwordRegisterBody = phoneBody.extend({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(10).max(128),
  attribution: signupAttribution.optional(),
}).meta({ id: 'PasswordRegister' });

export type PasswordRegisterInput = z.output<typeof passwordRegisterBody>;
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
