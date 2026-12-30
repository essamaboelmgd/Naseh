import { signupAttribution } from '@/features/marketing/campaign';
import { client } from '@/lib/api/generated/client.gen';
import {
  postAuthLinkEmail,
  postAuthLinkGoogle,
  getAuthProviders,
  postAuthLinkPhone,
  unwrap,
  type AuthSession,
} from '@/lib/api/client';

const withAttribution = <T extends object>(body: T) => ({
  ...body,
  attribution: signupAttribution(),
});

export const passwordLogin = (body: { identifier: string; password: string; totp?: string }) =>
  unwrap(client.post<{ 200: AuthSession }>({ url: '/v1/auth/password/login', body }));

export const phoneLogin = (body: { phone: string; code: string; totp?: string }) =>
  unwrap(
    client.post<{ 200: AuthSession }>({ url: '/v1/auth/otp/verify', body: withAttribution(body) }),
  );

export const googleLogin = (body: { idToken: string; totp?: string }) =>
  unwrap(
    client.post<{ 200: AuthSession }>({ url: '/v1/auth/google', body: withAttribution(body) }),
  );

export const requestEmailCode = (email: string) =>
  unwrap(client.post({ url: '/v1/auth/email/request', body: { email } }));

export const verifyEmailCode = (email: string, code: string, totp?: string) =>
  unwrap(
    client.post<{ 200: AuthSession }>({
      url: '/v1/auth/email/verify',
      body: withAttribution({ email, code, totp }),
    }),
  );

export const setPassword = (password: string) =>
  unwrap(client.post({ url: '/v1/auth/password/set', body: { password } }));

export const setupTotp = () =>
  unwrap(
    client.post<{ 200: { secret: string; uri: string } }>({ url: '/v1/auth/totp/setup', body: {} }),
  );

export const enableTotp = (code: string) =>
  unwrap(
    client.post<{ 200: { recoveryCodes: string[] } }>({
      url: '/v1/auth/totp/enable',
      body: { code },
    }),
  );

export const disableTotp = (code: string) =>
  unwrap(client.post({ url: '/v1/auth/totp/disable', body: { code } }));

export const linkGoogle = (idToken: string) => unwrap(postAuthLinkGoogle({ body: { idToken } }));

export const linkEmail = (email: string, code: string) =>
  unwrap(postAuthLinkEmail({ body: { email, code } }));

export const linkPhone = (phone: string, code: string) =>
  unwrap(postAuthLinkPhone({ body: { phone, code } }));

export const registerWithPassword = (body: { phone: string; email: string; password: string }) =>
  unwrap(
    client.post<{ 200: AuthSession }>({
      url: '/v1/auth/password/register',
      body: withAttribution(body),
    }),
  );

export const loadSignInMethods = () => unwrap(getAuthProviders());

export type SignInMethods = Awaited<ReturnType<typeof loadSignInMethods>>;
