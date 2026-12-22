import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { idParams, pagination } from '../../lib/http/schemas.js';
import { priceListResponse, setPricesBody, setPricesResponse } from '../prices/prices.schemas.js';
import {
  createInvestmentTypeBody,
  investmentTypeSchema,
  investmentTypesResponse,
  updateInvestmentTypeBody,
} from '../holdings/holdings.schemas.js';
import { plansResponse, planCode } from '../subscriptions/subscriptions.schemas.js';
import {
  adminUserDetail,
  auditListResponse,
  grantBody,
  overviewSchema,
  updatePlanBody,
  updateUserBody,
  userListQuery,
  userListResponse,
} from './admin.schemas.js';
import type { AdminService } from './admin.service.js';

const tag = 'Admin';

export function adminEndpoints(admin: AdminService) {
  return [
    endpoint({
      method: 'get',
      path: '/overview',
      tag,
      summary: 'Headline numbers for the admin dashboard',
      access: 'admin',
      response: overviewSchema,
      handler: () => admin.overview(),
    }),
    endpoint({
      method: 'get',
      path: '/users',
      tag,
      summary: 'Search and page through users',
      access: 'admin',
      query: userListQuery,
      response: userListResponse,
      handler: ({ query }) => admin.listUsers(query),
    }),
    endpoint({
      method: 'get',
      path: '/users/:id',
      tag,
      summary: 'One user with subscription history and audit trail',
      access: 'admin',
      params: idParams,
      response: adminUserDetail,
      handler: ({ params }) => admin.userDetail(params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/users/:id',
      tag,
      summary: 'Suspend, reactivate, or change role',
      access: 'admin',
      params: idParams,
      body: updateUserBody,
      response: adminUserDetail,
      handler: ({ auth, params, body }) => admin.updateUser(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'post',
      path: '/users/:id/subscription',
      tag,
      summary: 'Grant a plan for a number of days (FREE ends the current plan)',
      access: 'admin',
      params: idParams,
      body: grantBody,
      response: adminUserDetail,
      handler: ({ auth, params, body }) => admin.grantSubscription(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'get',
      path: '/audit',
      tag,
      summary: 'Every admin action, newest first',
      access: 'admin',
      query: pagination,
      response: auditListResponse,
      handler: ({ query }) => admin.auditLog(query.page, query.pageSize),
    }),
    endpoint({
      method: 'get',
      path: '/prices',
      tag,
      summary: 'Every manually priced instrument with its latest price and age',
      access: 'admin',
      response: priceListResponse,
      handler: () => admin.listPrices(),
    }),
    endpoint({
      method: 'put',
      path: '/prices',
      tag,
      summary: 'Set gold, stock or crypto prices; price alerts are checked straight away',
      access: 'admin',
      body: setPricesBody,
      response: setPricesResponse,
      handler: ({ auth, body }) => admin.setPrices(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/investment-types',
      tag,
      summary: 'Every investment type, including disabled ones',
      access: 'admin',
      response: investmentTypesResponse,
      handler: () => admin.listInvestmentTypes(),
    }),
    endpoint({
      method: 'post',
      path: '/investment-types',
      tag,
      summary: 'Add an investment type with a default rate and payout options',
      access: 'admin',
      body: createInvestmentTypeBody,
      response: investmentTypeSchema,
      status: 201,
      handler: ({ auth, body }) => admin.createInvestmentType(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/investment-types/:id',
      tag,
      summary: 'Rename, change defaults or disable an investment type',
      access: 'admin',
      params: idParams,
      body: updateInvestmentTypeBody,
      response: investmentTypeSchema,
      handler: ({ auth, params, body }) => admin.updateInvestmentType(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'patch',
      path: '/plans/:code',
      tag,
      summary: 'Change plan prices or limits',
      access: 'admin',
      params: z.object({ code: planCode }),
      body: updatePlanBody,
      response: plansResponse,
      handler: async ({ auth, params, body }) => ({
        plans: await admin.updatePlan(auth.userId, params.code, body),
      }),
    }),
  ];
}
