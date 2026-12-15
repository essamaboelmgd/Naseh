import { endpoint } from '../../lib/http/endpoint.js';
import { netWorthQuery, netWorthResponse } from './networth.schemas.js';
import type { NetWorthService } from './networth.service.js';

export function netWorthEndpoints(netWorth: NetWorthService) {
  return [
    endpoint({
      method: 'get',
      path: '/net-worth',
      tag: 'Net worth',
      summary: 'Assets minus liabilities with allocation in basis points, growth series and change',
      access: 'user',
      query: netWorthQuery,
      response: netWorthResponse,
      handler: ({ auth, query }) => netWorth.overview(auth.userId, query.range),
    }),
  ];
}
