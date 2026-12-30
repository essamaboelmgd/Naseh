import type { Request, Response } from 'express';
import { AppError } from '../../lib/errors.js';
import { endpoint } from '../../lib/http/endpoint.js';
import type { AuthService } from './auth.service.js';
import {
  authSession,
  emailBody,
  emailVerifyBody,
  emailRequested,
  passwordLoginBody,
  passwordRegisterBody,
  passwordSetBody,
  factorBody,
  totpSetup,
  totpRecovery,
  googleBody,
  googleSignInBody,
  otpRequested,
  phoneBody,
  providersSchema,
  refreshBody,
  verifyBody,
} from './auth.schemas.js';

export const REFRESH_COOKIE = 'naseh_refresh';
const COOKIE_PATH = '/v1/auth';
const tag = 'Auth';

export interface CookiePolicy {
  secure: boolean;
  sameSite: 'strict' | 'lax' | 'none';
  refreshTokenMaxAgeMs: number;
}

const isWebClient = (req: Request) => req.get('x-client') === 'web';
const requestContext = (req: Request) => ({ userAgent: req.get('user-agent'), ip: req.ip });

function deliver(
  req: Request,
  res: Response,
  session: Awaited<ReturnType<AuthService['refresh']>>,
  cookie: CookiePolicy,
) {
  if (!isWebClient(req)) return session;
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    httpOnly: true,
    secure: cookie.secure,
    sameSite: cookie.sameSite,
    path: COOKIE_PATH,
    maxAge: cookie.refreshTokenMaxAgeMs,
  });
  const { refreshToken: _omitted, ...rest } = session;
  return rest;
}

function readRefreshToken(req: Request, bodyToken: string | undefined) {
  const cookies = req.cookies as Record<string, string | undefined>;
  const token = bodyToken ?? cookies[REFRESH_COOKIE];
  if (!token) throw new AppError('UNAUTHENTICATED', 'Missing refresh token');
  return token;
}

export function authEndpoints(auth: AuthService, cookie: CookiePolicy) {
  return [
    endpoint({
      method: 'get',
      path: '/providers',
      tag,
      summary: 'Sign-in methods available on this server',
      access: 'public',
      response: providersSchema,
      handler: () => Promise.resolve(auth.providers()),
    }),
    endpoint({
      method: 'post',
      path: '/otp/request',
      tag,
      summary: 'Send a one-time sign-in code by SMS',
      access: 'public',
      body: phoneBody,
      response: otpRequested,
      handler: ({ body }) => auth.requestCode(body.phone),
    }),
    endpoint({
      method: 'post',
      path: '/otp/verify',
      tag,
      summary: 'Sign in with the one-time code; creates the account on first sign-in',
      access: 'public',
      body: verifyBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(
          req,
          res,
          await auth.signInWithPhone(
            body.phone,
            body.code,
            requestContext(req),
            body.totp,
            body.attribution,
          ),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/google',
      tag,
      summary: 'Sign in with a Google ID token',
      access: 'public',
      body: googleSignInBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(
          req,
          res,
          await auth.signInWithGoogle(
            body.idToken,
            requestContext(req),
            body.totp,
            body.attribution,
          ),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/email/request',
      tag,
      summary: 'Send an email sign-in code',
      access: 'public',
      body: emailBody,
      response: emailRequested,
      handler: ({ body }) => auth.requestEmail(body.email),
    }),
    endpoint({
      method: 'post',
      path: '/email/verify',
      tag,
      summary: 'Verify an email sign-in code',
      access: 'public',
      body: emailVerifyBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(
          req,
          res,
          await auth.signInWithEmail(
            body.email,
            body.code,
            requestContext(req),
            body.totp,
            body.attribution,
          ),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/password/login',
      tag,
      summary: 'Sign in with a password',
      access: 'public',
      body: passwordLoginBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(
          req,
          res,
          await auth.signInWithPassword(
            body.identifier,
            body.password,
            requestContext(req),
            body.totp,
          ),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/password/register',
      tag,
      summary: 'Create an account with a phone number, email and password while SMS codes are off',
      access: 'public',
      body: passwordRegisterBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(req, res, await auth.registerWithPassword(body, requestContext(req)), cookie),
    }),
    endpoint({
      method: 'post',
      path: '/password/set',
      tag,
      summary: 'Set a password after recent sign-in',
      access: 'user',
      body: passwordSetBody,
      response: null,
      handler: async ({ auth: session, body }) => {
        await auth.setPassword(session.userId, session.authTime, body.password);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/link/google',
      tag,
      summary: 'Link a verified Google identity',
      access: 'user',
      body: googleBody,
      response: null,
      handler: async ({ auth: session, body }) => {
        await auth.linkGoogle(session.userId, session.authTime, body.idToken);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/link/email',
      tag,
      summary: 'Link a verified email address',
      access: 'user',
      body: emailVerifyBody,
      response: null,
      handler: async ({ auth: session, body }) => {
        await auth.linkEmail(session.userId, session.authTime, body.email, body.code);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/link/phone',
      tag,
      summary: 'Link a verified mobile number',
      access: 'user',
      body: verifyBody,
      response: null,
      handler: async ({ auth: session, body }) => {
        await auth.linkPhone(session.userId, session.authTime, body.phone, body.code);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/totp/setup',
      tag,
      summary: 'Create an authenticator setup secret',
      access: 'user',
      response: totpSetup,
      handler: ({ auth: session }) => auth.setupTotp(session.userId, session.authTime),
    }),
    endpoint({
      method: 'post',
      path: '/totp/enable',
      tag,
      summary: 'Enable an authenticator',
      access: 'user',
      body: factorBody,
      response: totpRecovery,
      handler: ({ auth: session, body }) =>
        auth.enableTotp(session.userId, session.authTime, body.code),
    }),
    endpoint({
      method: 'post',
      path: '/totp/disable',
      tag,
      summary: 'Disable an authenticator',
      access: 'user',
      body: factorBody,
      response: null,
      handler: async ({ auth: session, body }) => {
        await auth.disableTotp(session.userId, session.authTime, body.code);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/refresh',
      tag,
      summary: 'Exchange a refresh token for a new access token (rotates the refresh token)',
      access: 'public',
      body: refreshBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(
          req,
          res,
          await auth.refresh(readRefreshToken(req, body.refreshToken), requestContext(req)),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/logout',
      tag,
      summary: 'Sign out this device',
      access: 'public',
      body: refreshBody,
      response: null,
      handler: async ({ req, res, body }) => {
        const cookies = req.cookies as Record<string, string | undefined>;
        const token = body.refreshToken ?? cookies[REFRESH_COOKIE];
        if (token) await auth.signOut(token);
        res.clearCookie(REFRESH_COOKIE, { path: COOKIE_PATH });
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/logout-all',
      tag,
      summary: 'Sign out every device',
      access: 'user',
      response: null,
      handler: async ({ auth: session, res }) => {
        await auth.signOutEverywhere(session.userId);
        res.clearCookie(REFRESH_COOKIE, { path: COOKIE_PATH });
        return undefined;
      },
    }),
  ];
}
