import { endpoint } from '../../lib/http/endpoint.js';
import {
  deleteProfileBody,
  meResponse,
  onboardingBody,
  updateProfileBody,
} from './users.schemas.js';
import { REFRESH_COOKIE } from '../auth/auth.routes.js';
import { AppError } from '../../lib/errors.js';
import { MINUTE } from '../../lib/time.js';
import type { UserService } from './users.service.js';

const tag = 'Profile';

export function userEndpoints(users: UserService) {
  return [
    endpoint({
      method: 'delete',
      path: '/me',
      tag,
      summary: 'Permanently delete the signed-in account',
      access: 'user',
      body: deleteProfileBody,
      response: null,
      handler: async ({ auth, res }) => {
        const age = Date.now() - auth.authTime;
        if (age < 0 || age > 10 * MINUTE) {
          throw new AppError('FORBIDDEN', 'Sign in again before deleting your account', {
            reason: 'RECENT_SIGN_IN_REQUIRED',
          });
        }
        await users.deleteProfile(auth.userId);
        res.clearCookie(REFRESH_COOKIE, { path: '/v1/auth' });
        return undefined;
      },
    }),
    endpoint({
      method: 'get',
      path: '/me',
      tag,
      summary: 'Signed-in user with plan and limits',
      access: 'user',
      response: meResponse,
      handler: ({ auth }) => users.me(auth.userId),
    }),
    endpoint({
      method: 'patch',
      path: '/me',
      tag,
      summary: 'Update profile fields',
      access: 'user',
      body: updateProfileBody,
      response: meResponse,
      handler: ({ auth, body }) => users.updateProfile(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/me/onboarding',
      tag,
      summary: 'Finish first-run setup',
      access: 'user',
      body: onboardingBody,
      response: meResponse,
      handler: ({ auth, body }) => users.completeOnboarding(auth.userId, body),
    }),
  ];
}
