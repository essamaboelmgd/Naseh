import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  createFamilyBody,
  familyResponse,
  inviteResponse,
  joinFamilyBody,
  sharingBody,
  updateFamilyBody,
} from './family.schemas.js';
import type { FamilyService } from './family.service.js';

export function familyEndpoints(family: FamilyService) {
  const tag = 'Family';
  return [
    endpoint({
      method: 'get',
      path: '/family',
      tag,
      summary: 'Get the current family and shared spending',
      access: 'user',
      response: familyResponse,
      handler: ({ auth }) => family.get(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/family',
      tag,
      summary: 'Create a family budget',
      access: 'user',
      body: createFamilyBody,
      response: familyResponse,
      status: 201,
      handler: ({ auth, body }) => family.create(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/family',
      tag,
      summary: 'Update the family budget',
      access: 'user',
      body: updateFamilyBody,
      response: familyResponse,
      handler: ({ auth, body }) => family.update(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/family/invite',
      tag,
      summary: 'Create a single-use family invitation',
      access: 'user',
      response: inviteResponse,
      handler: ({ auth }) => family.invite(auth.userId),
    }),
    endpoint({
      method: 'delete',
      path: '/family/invite',
      tag,
      summary: 'Revoke the pending invitation so its code stops working',
      access: 'user',
      response: null,
      handler: async ({ auth }) => {
        await family.revokeInvite(auth.userId);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/family/join',
      tag,
      summary: 'Join a family using an invitation',
      access: 'user',
      body: joinFamilyBody,
      response: familyResponse,
      handler: ({ auth, body }) => family.join(auth.userId, body.code),
    }),
    endpoint({
      method: 'patch',
      path: '/family/sharing',
      tag,
      summary: 'Set your spending sharing consent',
      access: 'user',
      body: sharingBody,
      response: familyResponse,
      handler: ({ auth, body }) => family.sharing(auth.userId, body.shareSpending),
    }),
    endpoint({
      method: 'delete',
      path: '/family/membership',
      tag,
      summary: 'Leave a family',
      access: 'user',
      response: null,
      handler: async ({ auth }) => {
        await family.leave(auth.userId);
        return undefined;
      },
    }),
    endpoint({
      method: 'delete',
      path: '/family/members/:id',
      tag,
      summary: 'Remove a family member',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await family.removeMember(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'delete',
      path: '/family',
      tag,
      summary: 'Delete your family',
      access: 'user',
      response: null,
      handler: async ({ auth }) => {
        await family.remove(auth.userId);
        return undefined;
      },
    }),
  ];
}
