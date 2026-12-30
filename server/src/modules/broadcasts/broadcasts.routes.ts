import { endpoint } from '../../lib/http/endpoint.js';
import type { BroadcastsService } from './broadcasts.service.js';
import {
  broadcastItem,
  broadcastListQuery,
  broadcastListResponse,
  broadcastPreviewBody,
  broadcastPreviewResponse,
  createBroadcastBody,
} from './broadcasts.schemas.js';

export function broadcastEndpoints(broadcasts: BroadcastsService) {
  return [
    endpoint({
      method: 'post',
      path: '/broadcasts/preview',
      tag: 'Admin',
      summary: 'Preview how many active non-demo users match a broadcast audience',
      access: 'admin',
      body: broadcastPreviewBody,
      response: broadcastPreviewResponse,
      handler: ({ body }) => broadcasts.preview(body),
    }),
    endpoint({
      method: 'post',
      path: '/broadcasts',
      tag: 'Admin',
      summary: 'Send an in-app notification to an audience',
      access: 'admin',
      body: createBroadcastBody,
      response: broadcastItem,
      handler: ({ auth, body }) => broadcasts.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/broadcasts',
      tag: 'Admin',
      summary: 'List broadcasts with sent and read counts',
      access: 'admin',
      query: broadcastListQuery,
      response: broadcastListResponse,
      handler: ({ query }) => broadcasts.list(query.page, query.pageSize),
    }),
  ];
}
