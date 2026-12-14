import { endpoint } from '../../lib/http/endpoint.js';
import { dashboardSchema } from './dashboard.schemas.js';
import type { DashboardService } from './dashboard.service.js';

export function dashboardEndpoints(dashboard: DashboardService) {
  return [
    endpoint({
      method: 'get',
      path: '/dashboard',
      tag: 'Dashboard',
      summary: 'Home screen: this month against last month, accounts and latest activity',
      access: 'user',
      response: dashboardSchema,
      handler: ({ auth }) => dashboard.overview(auth.userId),
    }),
  ];
}
