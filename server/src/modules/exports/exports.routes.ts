import { z } from 'zod';
import { endpoint } from '../../lib/http/endpoint.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { exportTransactions } from './transaction-export.js';

const querySchema = z.object({ format: z.enum(['csv', 'xlsx']).default('csv') });
const resultSchema = z
  .object({ fileName: z.string(), mimeType: z.string(), contentBase64: z.string() })
  .meta({ id: 'TransactionExport' });
const MAX_ROWS = 20_000;

export function exportEndpoints(db: Database, subscriptions: SubscriptionService) {
  return [
    endpoint({
      method: 'get',
      path: '/transactions',
      tag: 'Exports',
      summary: 'Export your transactions',
      access: 'user',
      query: querySchema,
      response: resultSchema,
      handler: async ({ auth, query, res }) => {
        await subscriptions.assertFeature(auth.userId, 'exports');
        res.setHeader('Cache-Control', 'no-store');
        const rows = await db.transaction.findMany({
          where: { userId: auth.userId },
          orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
          take: MAX_ROWS + 1,
          include: {
            account: { select: { name: true, currency: true } },
            toAccount: { select: { name: true, currency: true } },
            category: { select: { name: true } },
          },
        });
        if (rows.length > MAX_ROWS)
          throw new AppError('CONFLICT', 'Export exceeds the 20,000 transaction limit');
        const data = exportTransactions(rows, query.format);
        return {
          fileName: `naseh-transactions.${query.format}`,
          mimeType:
            query.format === 'csv'
              ? 'text/csv;charset=utf-8'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          contentBase64: data.toString('base64'),
        };
      },
    }),
  ];
}
