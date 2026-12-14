import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  accountDetailResponse,
  accountListResponse,
  accountSchema,
  adjustBalanceBody,
  cardSummarySchema,
  createAccountBody,
  institutionsPayload,
  institutionsResponse,
  listAccountsQuery,
  updateAccountBody,
} from './accounts.schemas.js';
import type { AccountService } from './accounts.service.js';

const tag = 'Accounts';

export function accountEndpoints(accounts: AccountService) {
  return [
    endpoint({
      method: 'get',
      path: '/institutions',
      tag,
      summary: 'Egyptian banks and wallets an account can belong to',
      access: 'public',
      response: institutionsResponse,
      handler: () => Promise.resolve(institutionsPayload),
    }),
    endpoint({
      method: 'get',
      path: '/accounts',
      tag,
      summary: 'Accounts with live balances and totals',
      access: 'user',
      query: listAccountsQuery,
      response: accountListResponse,
      handler: ({ auth, query }) => accounts.list(auth.userId, query.includeArchived),
    }),
    endpoint({
      method: 'post',
      path: '/accounts',
      tag,
      summary: 'Add an account, wallet, card or cash',
      access: 'user',
      body: createAccountBody,
      response: accountSchema,
      status: 201,
      handler: ({ auth, body }) => accounts.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/accounts/:id',
      tag,
      summary: 'One account with its balance over the last 30 days',
      access: 'user',
      params: idParams,
      response: accountDetailResponse,
      handler: ({ auth, params }) => accounts.detail(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/accounts/:id',
      tag,
      summary: 'Rename, archive or change an account',
      access: 'user',
      params: idParams,
      body: updateAccountBody,
      response: accountSchema,
      handler: ({ auth, params, body }) => accounts.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/accounts/:id',
      tag,
      summary: 'Delete an account and every transaction in or out of it',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await accounts.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'get',
      path: '/accounts/:id/card',
      tag,
      summary: 'Credit card: what is owed, the limit, statement and due dates, minimum payment',
      access: 'user',
      params: idParams,
      response: cardSummarySchema,
      handler: ({ auth, params }) => accounts.card(auth.userId, params.id),
    }),
    endpoint({
      method: 'post',
      path: '/accounts/:id/adjust',
      tag,
      summary: 'Set the real balance; the difference is recorded outside the stats',
      access: 'user',
      params: idParams,
      body: adjustBalanceBody,
      response: accountSchema,
      handler: ({ auth, params, body }) => accounts.adjust(auth.userId, params.id, body.balance),
    }),
  ];
}
