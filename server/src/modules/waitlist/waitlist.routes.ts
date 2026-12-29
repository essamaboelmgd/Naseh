import { endpoint } from '../../lib/http/endpoint.js';
import { idParams, pagination } from '../../lib/http/schemas.js';
import type { VisitsService } from './visits.service.js';
import {
  joinWaitlistBody,
  launchSchema,
  visitBody,
  waitlistListResponse,
  waitlistPosition,
  waitlistSummarySchema,
} from './waitlist.schemas.js';
import type { WaitlistService } from './waitlist.service.js';

const tag = 'Waitlist';

export function launchEndpoints(waitlist: WaitlistService, visits: VisitsService) {
  return [
    endpoint({
      method: 'get',
      path: '/launch',
      tag,
      summary: 'Whether the app is in waitlist mode',
      access: 'public',
      response: launchSchema,
      handler: () => waitlist.launch(),
    }),
    endpoint({
      method: 'post',
      path: '/visit',
      tag,
      summary: 'Count one visit to the public pages, by campaign only',
      access: 'public',
      body: visitBody,
      response: null,
      handler: async ({ body }) => {
        await visits.record(body);
        return undefined;
      },
    }),
  ];
}

export function waitlistJoinEndpoints(waitlist: WaitlistService) {
  return [
    endpoint({
      method: 'post',
      path: '/',
      tag,
      summary: 'Join the waitlist; the same number or email again returns the first position',
      access: 'public',
      body: joinWaitlistBody,
      response: waitlistPosition,
      status: 201,
      handler: ({ body }) => waitlist.join(body),
    }),
  ];
}

export function adminWaitlistEndpoints(waitlist: WaitlistService, visits: VisitsService) {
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
    endpoint({
      method: 'get',
      path: '/waitlist/summary',
      tag,
      summary: 'Visits and sign-ups by campaign',
      access: 'admin',
      response: waitlistSummarySchema,
      handler: () => visits.summary(),
    }),
    endpoint({
      method: 'delete',
      path: '/waitlist/:id',
      tag,
      summary: 'Delete one person from the waitlist',
      access: 'admin',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await waitlist.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
