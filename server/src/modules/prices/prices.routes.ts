import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import type { AlertService } from './alerts.service.js';
import {
  alertEventsResponse,
  alertListResponse,
  alertSchema,
  createAlertBody,
  priceHistoryQuery,
  priceHistoryResponse,
  priceListQuery,
  priceListResponse,
  updateAlertBody,
} from './prices.schemas.js';
import type { PriceBook } from './prices.service.js';

const tag = 'Prices';

export function priceEndpoints(book: PriceBook, alerts: AlertService) {
  return [
    endpoint({
      method: 'get',
      path: '/prices',
      tag,
      summary: 'Latest gold, stock and crypto prices with day and week change and a stale flag',
      access: 'user',
      query: priceListQuery,
      response: priceListResponse,
      handler: ({ query }) => book.tradable(query.kind),
    }),
    endpoint({
      method: 'get',
      path: '/prices/history',
      tag,
      summary: 'Recorded market price history for one instrument',
      access: 'user',
      query: priceHistoryQuery,
      response: priceHistoryResponse,
      handler: ({ query }) => book.history(query.kind, query.symbol, query.days),
    }),
    endpoint({
      method: 'get',
      path: '/price-alerts',
      tag,
      summary: 'The user’s price alerts with the current price of each',
      access: 'user',
      response: alertListResponse,
      handler: ({ auth }) => alerts.list(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/price-alerts',
      tag,
      summary: 'Alert when gold, a stock or a coin goes above or below a price',
      access: 'user',
      body: createAlertBody,
      response: alertSchema,
      status: 201,
      handler: ({ auth, body }) => alerts.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/price-alerts/events',
      tag,
      summary: 'The latest alerts that fired',
      access: 'user',
      response: alertEventsResponse,
      handler: ({ auth }) => alerts.events(auth.userId),
    }),
    endpoint({
      method: 'patch',
      path: '/price-alerts/:id',
      tag,
      summary: 'Change the target, pause, or re-arm an alert',
      access: 'user',
      params: idParams,
      body: updateAlertBody,
      response: alertSchema,
      handler: ({ auth, params, body }) => alerts.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/price-alerts/:id',
      tag,
      summary: 'Delete an alert',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await alerts.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
