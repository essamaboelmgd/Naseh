import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  addContributionBody,
  contributionParams,
  createGoalBody,
  goalDetailResponse,
  goalListResponse,
  goalSchema,
  listGoalsQuery,
  updateContributionBody,
  updateGoalBody,
} from './goals.schemas.js';
import type { GoalService } from './goals.service.js';

const tag = 'Goals';

export function goalEndpoints(goals: GoalService) {
  return [
    endpoint({
      method: 'get',
      path: '/goals',
      tag,
      summary: 'Savings goals with progress, monthly need, ETA and a savings projection',
      access: 'user',
      query: listGoalsQuery,
      response: goalListResponse,
      handler: ({ auth, query }) => goals.list(auth.userId, query.includeArchived),
    }),
    endpoint({
      method: 'post',
      path: '/goals',
      tag,
      summary: 'Create a savings goal',
      access: 'user',
      body: createGoalBody,
      response: goalSchema,
      status: 201,
      handler: ({ auth, body }) => goals.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/goals/:id',
      tag,
      summary: 'One goal with its deposits and withdrawals',
      access: 'user',
      params: idParams,
      response: goalDetailResponse,
      handler: ({ auth, params }) => goals.detail(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/goals/:id',
      tag,
      summary: 'Change, archive or restore a goal',
      access: 'user',
      params: idParams,
      body: updateGoalBody,
      response: goalSchema,
      handler: ({ auth, params, body }) => goals.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/goals/:id',
      tag,
      summary: 'Delete a goal and its history',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await goals.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/goals/:id/contributions',
      financialMutation: true,
      tag,
      summary: 'Deposit into or withdraw from a goal',
      access: 'user',
      params: idParams,
      body: addContributionBody,
      response: goalDetailResponse,
      status: 201,
      handler: ({ auth, params, body }) => goals.contribute(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'patch',
      path: '/goals/:id/contributions/:contributionId',
      tag,
      summary: 'Correct the amount, date, note or account of a deposit or withdrawal',
      access: 'user',
      params: contributionParams,
      body: updateContributionBody,
      response: goalDetailResponse,
      handler: ({ auth, params, body }) =>
        goals.updateContribution(auth.userId, params.id, params.contributionId, body),
    }),
    endpoint({
      method: 'delete',
      path: '/goals/:id/contributions/:contributionId',
      tag,
      summary: 'Undo a deposit or withdrawal',
      access: 'user',
      params: contributionParams,
      response: goalDetailResponse,
      handler: ({ auth, params }) =>
        goals.removeContribution(auth.userId, params.id, params.contributionId),
    }),
  ];
}
