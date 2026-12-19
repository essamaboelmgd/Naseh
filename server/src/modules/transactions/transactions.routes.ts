import { endpoint } from '../../lib/http/endpoint.js';
import { idParams } from '../../lib/http/schemas.js';
import {
  bulkCategorizeBody,
  bulkDeleteBody,
  bulkResult,
  createTransactionBody,
  listTransactionsQuery,
  refundBody,
  transactionPageSchema,
  transactionSchema,
  transferFeeQuery,
  transferFeeResponse,
  updateTransactionBody,
} from './transactions.schemas.js';
import type { TransactionService } from './transactions.service.js';

const tag = 'Transactions';

export function transactionEndpoints(transactions: TransactionService) {
  return [
    endpoint({
      method: 'get',
      path: '/transactions',
      tag,
      summary: 'Search and filter transactions, newest first, with totals',
      access: 'user',
      query: listTransactionsQuery,
      response: transactionPageSchema,
      handler: ({ auth, query }) => transactions.list(auth.userId, query),
    }),
    endpoint({
      method: 'post',
      path: '/transactions',
      financialMutation: true,
      tag,
      summary: 'Record an expense, income or transfer',
      access: 'user',
      body: createTransactionBody,
      response: transactionSchema,
      status: 201,
      handler: ({ auth, body }) => transactions.create(auth.userId, body),
    }),
    endpoint({
      method: 'get',
      path: '/transactions/transfer-fee',
      tag,
      summary: 'The fee a transfer from this account usually costs',
      access: 'user',
      query: transferFeeQuery,
      response: transferFeeResponse,
      handler: ({ auth, query }) =>
        transactions.transferFee(auth.userId, query.accountId, query.amount),
    }),
    endpoint({
      method: 'post',
      path: '/transactions/bulk-delete',
      tag,
      summary: 'Delete up to 100 transactions',
      access: 'user',
      body: bulkDeleteBody,
      response: bulkResult,
      handler: ({ auth, body }) => transactions.bulkDelete(auth.userId, body.ids),
    }),
    endpoint({
      method: 'post',
      path: '/transactions/bulk-categorize',
      tag,
      summary: 'Move up to 100 transactions to one category',
      access: 'user',
      body: bulkCategorizeBody,
      response: bulkResult,
      handler: ({ auth, body }) =>
        transactions.bulkCategorize(auth.userId, body.ids, body.categoryId),
    }),
    endpoint({
      method: 'get',
      path: '/transactions/:id',
      tag,
      summary: 'One transaction',
      access: 'user',
      params: idParams,
      response: transactionSchema,
      handler: ({ auth, params }) => transactions.get(auth.userId, params.id),
    }),
    endpoint({
      method: 'patch',
      path: '/transactions/:id',
      tag,
      summary: 'Change a transaction',
      access: 'user',
      params: idParams,
      body: updateTransactionBody,
      response: transactionSchema,
      handler: ({ auth, params, body }) => transactions.update(auth.userId, params.id, body),
    }),
    endpoint({
      method: 'delete',
      path: '/transactions/:id',
      tag,
      summary: 'Delete a transaction and its refunds',
      access: 'user',
      params: idParams,
      response: null,
      handler: async ({ auth, params }) => {
        await transactions.remove(auth.userId, params.id);
        return undefined;
      },
    }),
    endpoint({
      method: 'post',
      path: '/transactions/:id/refund',
      financialMutation: true,
      tag,
      summary: 'Record money coming back for an expense',
      access: 'user',
      params: idParams,
      body: refundBody,
      response: transactionSchema,
      status: 201,
      handler: ({ auth, params, body }) => transactions.refund(auth.userId, params.id, body),
    }),
  ];
}
