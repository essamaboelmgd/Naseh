import { endpoint } from '../../lib/http/endpoint.js';
import { healthSchema } from './health.schemas.js';
import type { HealthService } from './health.service.js';

export function healthEndpoints(health: HealthService) {
  return [
    endpoint({
      method: 'get',
      path: '/health-score',
      tag: 'Plan',
      summary: 'Financial health score from 0 to 100, with a reason for each part',
      access: 'user',
      response: healthSchema,
      handler: ({ auth }) => health.overview(auth.userId),
    }),
  ];
}
