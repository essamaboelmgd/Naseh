import { endpoint } from '../../lib/http/endpoint.js';
import {
  planPreviewSchema,
  planSchema,
  previewPlanBody,
  safeToSpendSchema,
  updatePlanBody,
} from './plan.schemas.js';
import type { PlanService } from './plan.service.js';

const tag = 'Plan';

export function planEndpoints(plan: PlanService) {
  return [
    endpoint({
      method: 'get',
      path: '/plan',
      tag,
      summary:
        'Monthly plan from the salary day: income, obligations, goals, split, timeline, health',
      access: 'user',
      response: planSchema,
      handler: ({ auth }) => plan.overview(auth.userId),
    }),
    endpoint({
      method: 'patch',
      path: '/plan',
      tag,
      summary:
        'Change the plan strategy or custom split, investment split, expected income or emergency-fund target',
      access: 'user',
      body: updatePlanBody,
      response: planSchema,
      handler: ({ auth, body }) => plan.updateSettings(auth.userId, body),
    }),
    endpoint({
      method: 'post',
      path: '/plan/preview',
      tag,
      summary: 'Amounts a split would give from the expected income, without saving it',
      access: 'user',
      body: previewPlanBody,
      response: planPreviewSchema,
      handler: ({ auth, body }) => plan.preview(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/safe-to-spend',
      tag,
      summary: 'What can be spent today, with the figures it comes from',
      access: 'user',
      response: safeToSpendSchema,
      handler: ({ auth }) => plan.todaySafeToSpend(auth.userId),
    }),
  ];
}
