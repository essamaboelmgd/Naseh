import { createHash } from 'node:crypto';
import type { z } from 'zod';
import type { CaptureCandidate } from '../../generated/prisma/client.js';
import type { candidateInput } from './capture.schemas.js';

type Input = z.output<typeof candidateInput>;

/** Bank sender names compare without case, width or spacing differences. */
export function normalizeSender(sender: string) {
  return sender.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}

export function candidateFingerprint(input: Input, sender: string | null) {
  const scope = [input.source, sender, input.source === 'STATEMENT' ? input.accountId : null];
  const identity = input.externalId
    ? ['id', input.externalId]
    : [
        'content',
        input.accountId,
        input.type,
        input.amount,
        input.currency,
        new Date(input.occurredAt).toISOString(),
        input.title,
      ];
  return createHash('sha256')
    .update(JSON.stringify([scope, identity]))
    .digest('hex');
}

export function presentCandidate(row: CaptureCandidate) {
  return {
    id: row.id,
    source: row.source,
    status: row.status,
    type: row.type as Input['type'],
    amount: Number(row.amount),
    currency: row.currency,
    occurredAt: row.occurredAt.toISOString(),
    title: row.title,
    sender: row.sender,
    accountId: row.accountId,
    transactionId: row.transactionId,
    balanceAfter: row.balanceAfter === null ? null : Number(row.balanceAfter),
    counterparty: row.counterparty,
    createdAt: row.createdAt.toISOString(),
  };
}
