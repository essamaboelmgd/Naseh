import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import type { LedgerService } from './ledger.service.js';
import {
  createLedgerBody,
  ledgerEntrySchema,
  ledgerListQuery,
  ledgerListResponse,
  updateLedgerBody,
} from './ledger.schemas.js';

export function ledgerEndpoints(service: LedgerService) {
  return [
    endpoint({
      method: 'get',
      path: '/ledger',
      tag: 'Admin',
      summary: 'Page through business ledger entries',
      access: 'admin',
      query: ledgerListQuery,
      response: ledgerListResponse,
      handler: ({ query }) => service.list(query),
    }),
    endpoint({
      method: 'post',
      path: '/ledger',
      tag: 'Admin',
      summary: 'Record a business ledger entry',
      access: 'admin',
      body: createLedgerBody,
      response: ledgerEntrySchema,
      status: 201,
      handler: ({ auth, body }) => service.create(auth.userId, body),
    }),
    endpoint({
      method: 'patch',
      path: '/ledger/:id',
      tag: 'Admin',
      summary: 'Edit a business ledger entry',
      access: 'admin',
      params: idParams,
      body: updateLedgerBody,
      response: ledgerEntrySchema,
      handler: ({ auth, params, body }) => service.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/ledger/:id',
      tag: 'Admin',
      summary: 'Delete a business ledger entry',
      access: 'admin',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await service.remove(auth.userId, params.id);
        return undefined;
      },
    }),
  ];
}
