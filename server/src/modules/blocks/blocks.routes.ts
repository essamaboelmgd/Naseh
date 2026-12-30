import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  blockEntrySchema,
  blockUserBody,
  blockUserResponse,
  blocksQuery,
  blocksResponse,
  createBlockBody,
  createBlockResponse,
  unblockResponse,
  updateBlockBody,
} from './blocks.schemas.js';
import type { BlocksService } from './blocks.service.js';

const tag = 'Admin';

export function blocksEndpoints(blocks: BlocksService) {
  return [
    endpoint({
      method: 'get',
      path: '/blocks',
      tag,
      summary: 'Search and page through blocked sign-in details and addresses',
      access: 'admin',
      query: blocksQuery,
      response: blocksResponse,
      handler: ({ query }) => blocks.list(query),
    }),
    endpoint({
      method: 'post',
      path: '/blocks',
      tag,
      summary: 'Block a phone, email or public IP address',
      access: 'admin',
      body: createBlockBody,
      response: createBlockResponse,
      status: 201,
      handler: ({ auth, req, body }) => blocks.create(auth.userId, req.ip, body),
    }),
    endpoint({
      method: 'patch',
      path: '/blocks/:id',
      tag,
      summary: 'Correct the reason of a block entry',
      access: 'admin',
      params: idParams,
      body: updateBlockBody,
      response: blockEntrySchema,
      handler: ({ auth, params, body }) => blocks.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/blocks/:id',
      tag,
      summary: 'Remove a block entry without reactivating a suspended account',
      access: 'admin',
      params: idParams,
      response: unblockResponse,
      handler: ({ auth, params }) => blocks.remove(auth.userId, params.id),
    }),
    endpoint({
      method: 'post',
      path: '/users/:id/block',
      tag,
      summary: 'Block a user’s phone, email and optionally their last address',
      access: 'admin',
      params: idParams,
      body: blockUserBody,
      response: blockUserResponse,
      status: 201,
      handler: ({ auth, params, req, body }) =>
        blocks.blockUser(auth.userId, params.id, req.ip, body),
    }),
  ];
}
