import { createHash } from 'node:crypto';
import type { Request } from 'express';
import type { Prisma } from '../generated/prisma/client.js';
import { AppError } from './errors.js';
import type { transactionScope } from './transaction-scope.js';

function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => JSON.stringify(key) + ':' + canonical(item))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}

export function financialRequests(scope: ReturnType<typeof transactionScope>) {
  async function execute(
    req: Request,
    userId: string,
    work: () => Promise<unknown>,
  ): Promise<unknown> {
    const key = req.get('Idempotency-Key');
    // Older clients may omit the header. Only keyed requests have replay protection.
    if (key === undefined) return work();
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(key))
      throw new AppError('VALIDATION_FAILED', 'Invalid Idempotency-Key');

    const requestHash = createHash('sha256')
      .update(canonical([req.method, req.baseUrl + req.path, req.body ?? null]))
      .digest('hex');
    return scope.run(async (tx) => {
      const identity = { userId, key };
      // PostgreSQL waits for a concurrent insert of the same key to commit or roll back.
      const inserted = await tx.financialRequest.createMany({
        data: [{ ...identity, requestHash, response: {} }],
        skipDuplicates: true,
      });
      if (!inserted.count) {
        const previous = await tx.financialRequest.findUniqueOrThrow({
          where: { userId_key: identity },
        });
        if (previous.requestHash !== requestHash)
          throw new AppError('CONFLICT', 'This idempotency key was used for a different request');
        return previous.response;
      }
      const result = await work();
      await tx.financialRequest.update({
        where: { userId_key: identity },
        data: { response: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue },
      });
      return result;
    });
  }
  return { execute };
}
