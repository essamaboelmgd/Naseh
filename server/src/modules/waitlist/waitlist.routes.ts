import { endpoint } from '../../lib/http/endpoint.js';
import { pagination } from '../../lib/http/schemas.js';
import {
  joinWaitlistBody,
  launchSchema,
  waitlistListResponse,
  waitlistPosition,
} from './waitlist.schemas.js';
import type { WaitlistService } from './waitlist.service.js';

const tag = 'Waitlist';

export function launchEndpoints(waitlist: WaitlistService) {
  return [
    endpoint({
      method: 'get',
      path: '/launch',
      tag,
      summary: 'Whether the app is in waitlist mode',
      access: 'public',
      response: launchSchema,
      handler: () => Promise.resolve(waitlist.launch()),
    }),
  ];
}

export function waitlistJoinEndpoints(waitlist: WaitlistService) {
  return [
    endpoint({
      method: 'post',
      path: '/',
      tag,
      summary: 'Join the waitlist; joining again with the same number returns the same position',
      access: 'public',
      body: joinWaitlistBody,
      response: waitlistPosition,
      status: 201,
      handler: ({ body }) => waitlist.join(body),
    }),
  ];
}

export function adminWaitlistEndpoints(waitlist: WaitlistService) {
  return [
    endpoint({
      method: 'get',
      path: '/waitlist',
      tag,
      summary: 'Everyone on the waitlist, newest first',
      access: 'admin',
      query: pagination,
      response: waitlistListResponse,
      handler: ({ query }) => waitlist.list(query.page, query.pageSize),
    }),
  ];
}
