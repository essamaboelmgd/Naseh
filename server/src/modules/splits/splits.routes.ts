import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  createSplitBody,
  listSplitsQuery,
  previewSplitBody,
  publicParticipantParams,
  publicSplitSchema,
  publicTokenParams,
  settleParticipantBody,
  settleParticipantParams,
  splitDetailSchema,
  splitListResponse,
  splitPreviewResponse,
  updateSplitBody,
} from './splits.schemas.js';
import type { SplitService } from './splits.service.js';

const tag = 'Splits';

export function splitEndpoints(splits: SplitService) {
  return [
    endpoint({
      method: 'get',
      path: '/splits',
      tag,
      summary: 'Bills split with friends, newest first',
      access: 'user',
      query: listSplitsQuery,
      response: splitListResponse,
      handler: ({ auth, query }) => splits.list(auth.userId, query),
    }),
    endpoint({
      method: 'post',
      path: '/splits',
      financialMutation: true,
      tag,
      summary: 'Split a bill, record the own share and what the others owe',
      access: 'user',
      body: createSplitBody,
      response: splitDetailSchema,
      status: 201,
      handler: ({ auth, body }) => splits.create(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/splits/preview',
      tag,
      summary: 'What each person would pay, without saving anything',
      access: 'user',
      body: previewSplitBody,
      response: splitPreviewResponse,
      handler: ({ body }) => Promise.resolve(splits.preview(body)),
    }),
    endpoint({
      method: 'get',
      path: '/splits/:id',
      tag,
      summary: 'One split with its participants, items and public link',
      access: 'user',
      params: idParams,
      response: splitDetailSchema,
      handler: ({ auth, params }) => splits.get(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/splits/:id',
      tag,
      summary: 'Rename a split',
      access: 'user',
      params: idParams,
      body: updateSplitBody,
      response: splitDetailSchema,
      handler: ({ auth, params, body }) => splits.rename(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'post',
      path: '/splits/:id/token',
      tag,
      summary: 'Replace the public link so the old one stops working',
      access: 'user',
      params: idParams,
      response: splitDetailSchema,
      handler: ({ auth, params }) => splits.regenerateToken(auth.userId, params.id),
    }),
    endpoint({
      method: 'delete',
      path: '/splits/:id',
      tag,
      summary: 'Delete a split with its debts and the expense it recorded',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await splits.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/splits/:id/participants/:pid/settle',
      financialMutation: true,
      tag,
      summary: 'Confirm a participant paid: records a payment on their debt',
      access: 'user',
      params: settleParticipantParams,
      body: settleParticipantBody,
      response: splitDetailSchema,
      handler: ({ auth, params, body }) =>
        splits.settleParticipant(auth.userId, params.id, params.pid, body),
    }),
  ];
}

export function publicSplitEndpoints(splits: SplitService) {
  return [
    endpoint({
      method: 'get',
      path: '/splits/:token',
      tag: 'Public splits',
      summary: 'A shared bill, for the people who split it',
      access: 'public',
      params: publicTokenParams,
      response: publicSplitSchema,
      handler: ({ params }) => splits.viewPublic(params.token),
    }),
    endpoint({
      method: 'post',
      path: '/splits/:token/participants/:id/claim',
      tag: 'Public splits',
      summary: 'A participant says they paid their share',
      access: 'public',
      params: publicParticipantParams,
      response: publicSplitSchema,
      handler: ({ params }) => splits.claimPublic(params.token, params.id),
    }),
  ];
}
