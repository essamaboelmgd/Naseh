import { endpoint } from '../../lib/http/endpoint.js';
import type { ReportsService } from './reports.service.js';
import {
  analyticsQuery,
  analyticsResponse,
  financeQuery,
  financeResponse,
  marketingQuery,
  marketingResponse,
} from './reports.schemas.js';

export function reportsEndpoints(service: ReportsService) {
  return [
    endpoint({
      method: 'get',
      path: '/finance',
      tag: 'Admin',
      summary: 'Summarize revenue, costs and distributions',
      access: 'admin',
      query: financeQuery,
      response: financeResponse,
      handler: ({ query }) => service.finance(query),
    }),
    endpoint({
      method: 'get',
      path: '/marketing',
      tag: 'Admin',
      summary: 'Compare campaign visits, joins, accounts and paid orders',
      access: 'admin',
      query: marketingQuery,
      response: marketingResponse,
      handler: ({ query }) => service.marketing(query),
    }),
    endpoint({
      method: 'get',
      path: '/analytics',
      tag: 'Admin',
      summary: 'Compare account activation and recording activity by period',
      access: 'admin',
      query: analyticsQuery,
      response: analyticsResponse,
      handler: ({ query }) => service.analytics(query),
    }),
  ];
}
