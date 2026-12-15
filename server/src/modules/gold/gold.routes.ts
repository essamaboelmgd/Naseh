import { endpoint } from '../../lib/http/endpoint.js';
import { goldResponse } from './gold.schemas.js';
import type { GoldService } from './gold.service.js';

export function goldEndpoints(gold: GoldService) {
  return [
    endpoint({
      method: 'get',
      path: '/gold',
      tag: 'Net worth',
      summary:
        'The gold screen: value, price per karat with change, the pound, holdings and alerts',
      access: 'user',
      response: goldResponse,
      handler: ({ auth }) => gold.overview(auth.userId),
    }),
  ];
}
