import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  budgetDetailResponse,
  budgetListResponse,
  budgetSchema,
  createBudgetBody,
  listBudgetsQuery,
  updateBudgetBody,
} from './budgets.schemas.js';
import type { BudgetService } from './budgets.service.js';

const tag = 'Budgets';

export function budgetEndpoints(budgets: BudgetService) {
  return [
    endpoint({
      method: 'get',
      path: '/budgets',
      tag,
      summary: 'Budgets with what was spent so far this period',
      access: 'user',
      query: listBudgetsQuery,
      response: budgetListResponse,
      handler: ({ auth, query }) => budgets.list(auth.userId, query.includeArchived),
    }),
    endpoint({
      method: 'post',
      path: '/budgets',
      tag,
      summary: 'Set a spending limit on one or more categories',
      access: 'user',
      body: createBudgetBody,
      response: budgetSchema,
      status: 201,
      handler: ({ auth, body }) => budgets.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/budgets/:id',
      tag,
      summary: 'One budget with its last 6 periods and latest transactions',
      access: 'user',
      params: idParams,
      response: budgetDetailResponse,
      handler: ({ auth, params }) => budgets.detail(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/budgets/:id',
      tag,
      summary: 'Change, archive or restore a budget',
      access: 'user',
      params: idParams,
      body: updateBudgetBody,
      response: budgetSchema,
      handler: ({ auth, params, body }) => budgets.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/budgets/:id',
      tag,
      summary: 'Delete a budget',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await budgets.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
