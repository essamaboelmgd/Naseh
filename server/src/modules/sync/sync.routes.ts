import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { isoDate } from '../../lib/http/schemas.js';
import { AppError } from '../../lib/errors.js';
import { sha256 } from '../../lib/crypto.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import { createTransactionBody, transactionSchema } from '../transactions/transactions.schemas.js';
import type { TransactionService } from '../transactions/transactions.service.js';

const syncBody = z
  .object({
    mutationId: z.uuid(),
    transaction: createTransactionBody.extend({ occurredAt: isoDate }),
  })
  .meta({ id: 'SyncTransaction' });

export function syncEndpoints(db: Database, transactions: TransactionService) {
  return [
    endpoint({
      method: 'post',
      path: '/transactions',
      tag: 'Sync',
      summary: 'Submit a queued transaction once',
      access: 'user',
      body: syncBody,
      response: transactionSchema,
      handler: ({ auth, body }) =>
        db.$transaction(async (tx) => {
          await lockRow(tx, 'User', auth.userId);
          const requestHash = sha256(JSON.stringify(body.transaction));
          const key = { userId: auth.userId, mutationId: body.mutationId };
          const previous = await tx.syncMutation.findUnique({ where: { userId_mutationId: key } });
          if (previous) {
            if (previous.requestHash !== requestHash)
              throw new AppError('CONFLICT', 'This sync identifier was used for different data');
            try {
              return await transactions.getUnrestricted(auth.userId, previous.transactionId, tx);
            } catch (error) {
              if (error instanceof AppError && error.code === 'NOT_FOUND')
                throw new AppError('CONFLICT', 'The previously synced transaction was deleted');
              throw error;
            }
          }
          const result = await transactions.create(auth.userId, body.transaction, tx);
          await tx.syncMutation.create({ data: { ...key, requestHash, transactionId: result.id } });
          return result;
        }),
    }),
  ];
}
