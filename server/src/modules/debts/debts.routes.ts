import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  createDebtBody,
  debtDetailSchema,
  debtGroupsResponse,
  debtListResponse,
  listDebtsQuery,
  payDebtBody,
  paymentParams,
  settleDebtsBody,
  settleResponse,
  updateDebtBody,
  updatePaymentBody,
} from './debts.schemas.js';
import type { DebtService } from './debts.service.js';

const tag = 'Debts';

export function debtEndpoints(debts: DebtService) {
  return [
    endpoint({
      method: 'get',
      path: '/debts',
      tag,
      summary: 'Money lent and borrowed, with a summary of what is outstanding',
      access: 'user',
      query: listDebtsQuery,
      response: debtListResponse,
      handler: ({ auth, query }) => debts.list(auth.userId, query),
    }),
    endpoint({
      method: 'post',
      path: '/debts',
      tag,
      summary: 'Record money lent or borrowed',
      access: 'user',
      body: createDebtBody,
      response: debtDetailSchema,
      status: 201,
      handler: ({ auth, body }) => debts.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/debts/groups',
      tag,
      summary: 'Debts grouped by trip or occasion',
      access: 'user',
      response: debtGroupsResponse,
      handler: ({ auth }) => debts.groups(auth.userId),
    }),
    endpoint({
      method: 'post',
      path: '/debts/settle',
      financialMutation: true,
      tag,
      summary: 'Pay off the selected debts, all of the same direction',
      access: 'user',
      body: settleDebtsBody,
      response: settleResponse,
      handler: ({ auth, body }) => debts.settleSelected(auth.userId, body.ids, body.accountId),
    }),
    endpoint({
      method: 'get',
      path: '/debts/:id',
      tag,
      summary: 'One debt with its payments',
      access: 'user',
      params: idParams,
      response: debtDetailSchema,
      handler: ({ auth, params }) => debts.get(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/debts/:id',
      tag,
      summary: 'Change a debt',
      access: 'user',
      params: idParams,
      body: updateDebtBody,
      response: debtDetailSchema,
      handler: ({ auth, params, body }) => debts.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/debts/:id',
      tag,
      summary: 'Delete a debt; refused while repayments moved money',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await debts.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/debts/:id/payments',
      financialMutation: true,
      tag,
      summary: 'Record a payment on a debt',
      access: 'user',
      params: idParams,
      body: payDebtBody,
      response: debtDetailSchema,
      status: 201,
      handler: ({ auth, params, body }) => debts.pay(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'patch',
      path: '/debts/:id/payments/:paymentId',
      tag,
      summary: 'Correct the amount, date, note or account of a payment',
      access: 'user',
      params: paymentParams,
      body: updatePaymentBody,
      response: debtDetailSchema,
      handler: ({ auth, params, body }) =>
        debts.updatePayment(auth.userId, params.id, params.paymentId, body),
    }),
    endpoint({
      method: 'delete',
      path: '/debts/:id/payments/:paymentId',
      tag,
      summary: 'Undo a payment',
      access: 'user',
      params: paymentParams,
      response: debtDetailSchema,
      handler: ({ auth, params }) => debts.removePayment(auth.userId, params.id, params.paymentId),
    }),
  ];
}
