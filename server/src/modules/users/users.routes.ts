import { endpoint } from '../../lib/http/endpoint.js';
import { meResponse, onboardingBody, updateProfileBody } from './users.schemas.js';
import type { UserService } from './users.service.js';

const tag = 'Profile';

export function userEndpoints(users: UserService) {
  return [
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
