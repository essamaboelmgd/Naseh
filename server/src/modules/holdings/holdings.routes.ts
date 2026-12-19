import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  createHoldingBody,
  holdingDetailResponse,
  holdingListResponse,
  holdingSchema,
  listHoldingsQuery,
  parseKinds,
  tradeBody,
  updateHoldingBody,
} from './holdings.schemas.js';
import type { HoldingService } from './holdings.service.js';

const tag = 'Holdings';

export function holdingEndpoints(holdings: HoldingService) {
  return [
    endpoint({
      method: 'get',
      path: '/holdings',
      tag,
      summary: 'Gold, stocks, certificates, real estate and crypto at today’s prices, with profit',
      access: 'user',
      query: listHoldingsQuery,
      response: holdingListResponse,
      handler: ({ auth, query }) =>
        holdings.list(auth.userId, parseKinds(query.kind), query.includeClosed),
    }),
    endpoint({
      method: 'post',
      path: '/holdings',
      tag,
      summary: 'Add an asset; the free plan keeps up to 5 open holdings',
      access: 'user',
      body: createHoldingBody,
      response: holdingSchema,
      status: 201,
      handler: ({ auth, body }) => holdings.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/holdings/:id',
      tag,
      summary: 'One holding with its purchases and sales',
      access: 'user',
      params: idParams,
      response: holdingDetailResponse,
      handler: ({ auth, params }) => holdings.detail(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/holdings/:id',
      tag,
      summary: 'Correct a holding, update a manual value, or close a certificate or manual asset',
      access: 'user',
      params: idParams,
      body: updateHoldingBody,
      response: holdingSchema,
      handler: ({ auth, params, body }) => holdings.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/holdings/:id',
      tag,
      summary: 'Delete a holding and its trades when none are account-linked',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await holdings.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/holdings/:id/buy',
      financialMutation: true,
      tag,
      summary: 'Buy more: quantity and cost are added and the average cost follows',
      access: 'user',
      params: idParams,
      body: tradeBody,
      response: holdingDetailResponse,
      status: 201,
      handler: ({ auth, params, body }) => holdings.buy(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'post',
      path: '/holdings/:id/sell',
      financialMutation: true,
      tag,
      summary: 'Sell part or all; the profit of the units sold is recorded',
      access: 'user',
      params: idParams,
      body: tradeBody,
      response: holdingDetailResponse,
      status: 201,
      handler: ({ auth, params, body }) => holdings.sell(auth.userId, params.id, body),
    }),
  ];
}
