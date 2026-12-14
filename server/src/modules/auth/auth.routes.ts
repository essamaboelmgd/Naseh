import type { Request, Response } from 'express';
import { AppError } from '../../lib/errors.js';
import { endpoint } from '../../lib/http/endpoint.js';
import type { AuthService } from './auth.service.js';
import { REFRESH_TOKEN_TTL_MS } from './sessions.js';
import {
  authSession,
  googleBody,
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
}

const isWebClient = (req: Request) => req.get('x-client') === 'web';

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
    maxAge: REFRESH_TOKEN_TTL_MS,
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
          await auth.signInWithPhone(body.phone, body.code, req.get('user-agent')),
          cookie,
        ),
    }),
    endpoint({
      method: 'post',
      path: '/google',
      tag,
      summary: 'Sign in with a Google ID token',
      access: 'public',
      body: googleBody,
      response: authSession,
      handler: async ({ req, res, body }) =>
        deliver(req, res, await auth.signInWithGoogle(body.idToken, req.get('user-agent')), cookie),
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
          await auth.refresh(readRefreshToken(req, body.refreshToken), req.get('user-agent')),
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
