import { createHash } from 'node:crypto';
import type { z } from 'zod';
import type { CaptureCandidate, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import { DAY } from '../../lib/time.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { TransactionService } from '../transactions/transactions.service.js';
import type {
  candidateInput,
  captureQuery,
  confirmBody,
  statementBody,
  statementExtractBody,
} from './capture.schemas.js';
import { statementCandidates } from './statement.js';
import { extractStatement } from './statement-extract.js';

type Input = z.output<typeof candidateInput>;

function present(row: CaptureCandidate) {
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
    createdAt: row.createdAt.toISOString(),
  };
}

function fingerprint(input: Input, sender: string | null) {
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

function invalid(field: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field });
}

export function createCaptureService(
  db: Database,
  subscriptions: SubscriptionService,
  transactions: TransactionService,
) {
  async function account(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    currency: string,
  ) {
    const owned = await tx.account.findFirst({ where: { userId, id }, select: { id: true } });
    if (!owned) throw new AppError('NOT_FOUND', 'Account not found');
    await lockRow(tx, 'Account', id);
    const found = await tx.account.findFirst({ where: { userId, id } });
    if (!found) throw new AppError('NOT_FOUND', 'Account not found');
    if (found.archivedAt || found.currency !== currency)
      invalid('accountId', 'Choose an active account in the candidate currency');
  }

  async function stage(userId: string, items: Input[]) {
    return db.$transaction(
      async (tx) => {
        await lockRow(tx, 'User', userId);
        const { limits } = await subscriptions.current(userId, tx);
        for (const source of new Set(items.map((item) => item.source))) {
          const feature =
            source === 'STATEMENT'
              ? 'statementImport'
              : source === 'RECEIPT'
                ? 'receiptScan'
                : null;
          if (feature && !limits[feature])
            throw new AppError('PLAN_LIMIT_REACHED', 'Your plan does not include this import', {
              feature,
            });
        }
        const existingSenders = await tx.captureCandidate.findMany({
          where: { userId, source: 'SMS' },
          distinct: ['sender'],
          select: { sender: true },
        });
        const senders = new Set(existingSenders.map((row) => row.sender));
        const result = [];
        let duplicateCount = 0;
        for (const input of items) {
          const sender = input.sender?.normalize('NFKC').toLowerCase().replace(/\s+/g, '') ?? null;
          if (input.source === 'SMS' && !sender) invalid('sender', 'SMS requires a bank sender');
          if (input.source !== 'SMS' && sender !== null)
            invalid('sender', 'Sender applies to SMS only');
          if (input.source === 'STATEMENT' && !input.accountId)
            invalid('accountId', 'Statement requires an account');
          if (new Date(input.occurredAt).getTime() > Date.now() + DAY)
            invalid('occurredAt', 'Future transactions cannot be imported');
          if (input.accountId) await account(tx, userId, input.accountId, input.currency);
          const key = fingerprint(input, sender);
          const duplicate = await tx.captureCandidate.findUnique({
            where: { userId_fingerprint: { userId, fingerprint: key } },
          });
          if (duplicate) {
            duplicateCount++;
            continue;
          }
          if (sender && !senders.has(sender)) {
            if (limits.bankSenders !== null && senders.size >= limits.bankSenders)
              throw new AppError('PLAN_LIMIT_REACHED', 'Your plan limits bank senders', {
                limit: 'bankSenders',
                max: limits.bankSenders,
              });
            senders.add(sender);
          }
          const row = await tx.captureCandidate.create({
            data: {
              userId,
              fingerprint: key,
              source: input.source,
              type: input.type,
              amount: BigInt(input.amount),
              currency: input.currency,
              occurredAt: new Date(input.occurredAt),
              title: input.title,
              sender,
              accountId: input.accountId,
            },
          });
          result.push(present(row));
        }
        return { items: result, duplicateCount };
      },
      { timeout: 20_000 },
    );
  }

  async function list(userId: string, query: z.output<typeof captureQuery>) {
    const where = {
      userId,
      status: query.status,
      ...(query.source ? { source: query.source } : {}),
    };
    const [rows, total] = await Promise.all([
      db.captureCandidate.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.captureCandidate.count({ where }),
    ]);
    return { items: rows.map(present), total, page: query.page, pageSize: query.pageSize };
  }

  async function owned(tx: Prisma.TransactionClient, userId: string, id: string) {
    const row = await tx.captureCandidate.findFirst({ where: { userId, id } });
    if (!row) throw new AppError('NOT_FOUND', 'Capture candidate not found');
    return row;
  }

  async function confirm(userId: string, id: string, input: z.output<typeof confirmBody>) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const row = await owned(tx, userId, id);
      if (row.status === 'CONFIRMED') return present(row);
      if (row.status !== 'PENDING') throw new AppError('CONFLICT', 'Candidate has been dismissed');
      if (row.accountId && row.source === 'STATEMENT' && row.accountId !== input.accountId)
        invalid('accountId', 'Statement must use its imported account');
      await account(tx, userId, input.accountId, row.currency);
      const transaction = await transactions.create(
        userId,
        {
          ...input,
          occurredAt: input.occurredAt ?? row.occurredAt.toISOString(),
        },
        tx,
      );
      return present(
        await tx.captureCandidate.update({
          where: { id },
          data: { status: 'CONFIRMED', transactionId: transaction.id },
        }),
      );
    });
  }

  async function dismiss(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const row = await owned(tx, userId, id);
      if (row.status === 'CONFIRMED')
        throw new AppError('CONFLICT', 'Candidate has been confirmed');
      if (row.status === 'DISMISSED') return present(row);
      return present(
        await tx.captureCandidate.update({ where: { id }, data: { status: 'DISMISSED' } }),
      );
    });
  }

  return {
    list,
    stage,
    confirm,
    dismiss,
    extract: async (userId: string, input: z.output<typeof statementExtractBody>) => {
      const { limits } = await subscriptions.current(userId);
      if (!limits.statementImport)
        throw new AppError('PLAN_LIMIT_REACHED', 'Your plan does not include this import', {
          feature: 'statementImport',
        });
      return extractStatement(input);
    },
    statement: (userId: string, input: z.output<typeof statementBody>) =>
      stage(userId, statementCandidates(input)),
  };
}

export type CaptureService = ReturnType<typeof createCaptureService>;
