import { endpoint } from '../../lib/http/endpoint.js';
import { plansResponse, subscriptionSchema } from './subscriptions.schemas.js';
import type { SubscriptionService } from './subscriptions.service.js';

const tag = 'Subscriptions';

export function subscriptionEndpoints(subscriptions: SubscriptionService) {
  return [
    endpoint({
      method: 'get',
      path: '/plans',
      tag,
      summary: 'Plans with prices (piastres) and limits',
      access: 'public',
      response: plansResponse,
      handler: async () => ({ plans: await subscriptions.listPlans() }),
    }),
    endpoint({
      method: 'get',
      path: '/subscription',
      tag,
      summary: 'Current plan, status and limits',
      access: 'user',
      response: subscriptionSchema,
      handler: ({ auth }) => subscriptions.current(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/subscription/trial',
      tag,
      summary: 'Start the one-time 7-day Premium trial',
      access: 'user',
      response: subscriptionSchema,
      status: 201,
      handler: ({ auth }) => subscriptions.startTrial(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/subscription/cancel',
      tag,
      summary: 'Stop renewal; access continues until the period ends',
      access: 'user',
      response: subscriptionSchema,
      handler: ({ auth }) => subscriptions.setCancelAtPeriodEnd(auth.userId, true),
    }),
    endpoint({
      method: 'post',
      path: '/subscription/resume',
      tag,
      summary: 'Undo a pending cancellation',
      access: 'user',
      response: subscriptionSchema,
      handler: ({ auth }) => subscriptions.setCancelAtPeriodEnd(auth.userId, false),
    }),
  ];
}
