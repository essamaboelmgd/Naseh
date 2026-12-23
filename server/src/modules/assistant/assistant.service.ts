import type { z } from 'zod';
import type { AssistantQuestion, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { dateKey, periodContaining } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { Logger } from '../../lib/logger.js';
import { lockRow } from '../../lib/row-lock.js';
import type { DashboardService } from '../dashboard/dashboard.service.js';
import { createSubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { TransactionService } from '../transactions/transactions.service.js';
import { providerSummary } from './assistant-summary.js';
import { askBody, proposalSchema, proposalTime, providerReplySchema } from './assistant.schemas.js';
import type { AssistantProvider } from './gemini.js';

const PROPOSAL_TTL = 15 * 60 * 1000;
/** Keeps the newest turns that fit, so a long chat never outgrows the model's input. */
const HISTORY_CHARACTERS = 24_000;

type Turn = { message: string; reply: string };

function recentTurns(turns: Turn[]): Turn[] {
  const kept: Turn[] = [];
  let used = 0;
  for (const turn of [...turns].reverse()) {
    used += turn.message.length + turn.reply.length;
    if (used > HISTORY_CHARACTERS) break;
    kept.unshift(turn);
  }
  return kept;
}

function expiry(row: AssistantQuestion) {
  return new Date(row.createdAt.getTime() + PROPOSAL_TTL);
}

function present(row: AssistantQuestion) {
  if (!row.status) throw new AppError('NOT_FOUND', 'Assistant action not found');
  return {
    id: row.id,
    status: row.status,
    transaction: proposalSchema.parse(row.proposal),
    transactionId: row.transactionId,
    createdAt: row.createdAt.toISOString(),
    expiresAt: expiry(row).toISOString(),
  };
}

export function createAssistantService(
  db: Database,
  transactions: TransactionService,
  provider: AssistantProvider,
  dashboard: DashboardService,
  logger?: Logger,
) {
  const subscriptions = createSubscriptionService(db);

  async function context(userId: string) {
    const overview = await dashboard.overview(userId);
    return {
      enabled: provider.enabled,
      currency: overview.currency,
      period: { start: overview.period.start, end: overview.period.end },
      income: overview.income.total,
      spending: overview.spending.total,
      safeToSpend: {
        availableToday: overview.safeToSpend.availableToday,
        dailyAllowance: overview.safeToSpend.dailyAllowance,
        status: overview.safeToSpend.status,
      },
    };
  }

  async function retained(userId: string, take: number) {
    const rows = await db.assistantQuestion.findMany({
      where: { userId, message: { not: null }, reply: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
    return rows.flatMap((row) =>
      row.message !== null && row.reply !== null
        ? [{ ...row, message: row.message, reply: row.reply }]
        : [],
    );
  }

  async function history(userId: string) {
    const rows = await retained(userId, 20);
    return {
      items: rows.reverse().map((row) => ({
        id: row.id,
        message: row.message,
        reply: row.reply,
        createdAt: row.createdAt.toISOString(),
        action: row.status ? present(row) : null,
      })),
    };
  }

  async function clearHistory(userId: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await tx.assistantQuestion.updateMany({
        where: { userId, message: { not: null } },
        data: { message: null, reply: null },
      });
    });
    return undefined;
  }

  /** A question that got no usable answer does not count toward the monthly quota. */
  async function release(questionId: string) {
    await db.assistantQuestion.deleteMany({ where: { id: questionId } });
  }

  async function ask(userId: string, input: z.output<typeof askBody>) {
    if (!askBody.safeParse(input).success)
      throw new AppError('VALIDATION_FAILED', 'Explicit consent and a valid message are required');

    const now = new Date();
    const question = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const { limits } = await subscriptions.current(userId, tx);
      const { start, end } = periodContaining(now);
      const used = await tx.assistantQuestion.count({
        where: { userId, createdAt: { gte: start, lt: end } },
      });
      const limit = limits.aiQuestionsPerMonth;
      if (limit !== null && used >= limit) {
        throw new AppError('PLAN_LIMIT_REACHED', 'Monthly Ask Naseh quota reached', {
          limit: 'aiQuestionsPerMonth',
          max: limit,
        });
      }
      if (!provider.enabled) throw new AppError('PROVIDER_DISABLED', 'Ask Naseh is unavailable');
      return tx.assistantQuestion.create({ data: { userId } });
    });

    const [accounts, categories, overview, previous] = await Promise.all([
      db.account.findMany({
        where: { userId, archivedAt: null },
        select: { id: true, name: true, currency: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        take: 100,
      }),
      db.category.findMany({
        where: { userId, archivedAt: null },
        select: { id: true, name: true, kind: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        take: 200,
      }),
      dashboard.overview(userId),
      input.history || !input.remember ? Promise.resolve([]) : retained(userId, 6),
    ]);

    let result: z.output<typeof providerReplySchema>;
    try {
      result = providerReplySchema.parse(
        await provider.ask({
          message: input.message,
          now: now.toISOString(),
          today: dateKey(now),
          accounts,
          categories,
          summary: providerSummary(overview),
          history: recentTurns(
            input.history ??
              previous.reverse().map((row) => ({ message: row.message, reply: row.reply })),
          ),
        }),
      );
    } catch (error) {
      logger?.warn(
        {
          err: error instanceof Error ? `${error.name}: ${error.message.slice(0, 300)}` : 'unknown',
        },
        'Ask Naseh reply failed',
      );
      await release(question.id);
      throw new AppError('INTERNAL', 'Ask Naseh could not generate a valid reply');
    }

    const proposal = result.transaction && {
      ...result.transaction,
      occurredAt: proposalTime(result.transaction.occurredAt, now),
    };
    if (
      proposal &&
      (!accounts.some((a) => a.id === proposal.accountId && a.currency === proposal.currency) ||
        !categories.some((c) => c.id === proposal.categoryId && c.kind === proposal.type) ||
        new Date(proposal.occurredAt).getTime() > Date.now() + 86_400_000)
    ) {
      await release(question.id);
      throw new AppError('INTERNAL', 'Ask Naseh proposed an invalid transaction');
    }

    if (!proposal && !input.remember) return { reply: result.reply, action: null };
    const row = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const updated = await tx.assistantQuestion.update({
        where: { id: question.id },
        data: {
          ...(proposal ? { status: 'PENDING', proposal } : {}),
          ...(input.remember ? { message: input.message, reply: result.reply } : {}),
        },
      });
      if (input.remember) {
        const obsolete = await tx.assistantQuestion.findMany({
          where: { userId, message: { not: null } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: 20,
          select: { id: true },
        });
        await tx.assistantQuestion.updateMany({
          where: { userId, id: { in: obsolete.map((item) => item.id) } },
          data: { message: null, reply: null },
        });
      }
      return updated;
    });
    return { reply: result.reply, action: proposal ? present(row) : null };
  }

  async function owned(tx: Prisma.TransactionClient, userId: string, id: string) {
    const row = await tx.assistantQuestion.findFirst({
      where: { userId, id, status: { not: null } },
    });
    if (!row) throw new AppError('NOT_FOUND', 'Assistant action not found');
    return row;
  }

  async function confirm(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const row = await owned(tx, userId, id);
      if (row.status === 'CONFIRMED') return present(row);
      if (row.status !== 'PENDING' || expiry(row) <= new Date())
        throw new AppError('CONFLICT', 'Assistant action is no longer pending');

      const { currency, ...input } = proposalSchema.parse(row.proposal);
      await lockRow(tx, 'Account', input.accountId);
      const account = await tx.account.findFirst({ where: { userId, id: input.accountId } });
      if (!account || account.currency !== currency)
        throw new AppError('CONFLICT', 'The proposed account is no longer available');
      const transaction = await transactions.create(userId, input, tx);
      const created = await tx.transaction.findUniqueOrThrow({ where: { id: transaction.id } });
      return present(
        await tx.assistantQuestion.update({
          where: { id },
          data: {
            status: 'CONFIRMED',
            transactionId: transaction.id,
            transactionUpdatedAt: created.updatedAt,
          },
        }),
      );
    });
  }

  async function undo(userId: string, id: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const row = await owned(tx, userId, id);
      if (row.status === 'UNDONE') return present(row);
      if (row.status !== 'CONFIRMED' || !row.transactionId)
        throw new AppError('CONFLICT', 'Confirm the action before undoing it');

      await lockRow(tx, 'Transaction', row.transactionId);
      const proposal = proposalSchema.parse(row.proposal);
      const current = await tx.transaction.findFirst({
        where: { id: row.transactionId, userId },
        include: { account: { select: { currency: true } } },
      });
      if (current) {
        // The general delete service has no transactional entry point. Guard this specific
        // reversal against edits and dependent finance records before deleting atomically.
        const split = await tx.splitBill.findFirst({
          where: { userId, transactionId: current.id },
        });
        const unchanged =
          current.updatedAt.getTime() === row.transactionUpdatedAt?.getTime() &&
          current.type === proposal.type &&
          current.amount === BigInt(proposal.amount) &&
          current.accountId === proposal.accountId &&
          current.categoryId === proposal.categoryId &&
          current.account.currency === proposal.currency &&
          current.title === proposal.title &&
          current.occurredAt.toISOString() === new Date(proposal.occurredAt).toISOString();
        if (!unchanged || split)
          throw new AppError('CONFLICT', 'The transaction has changed and cannot be undone');
        const deleted = await tx.transaction.deleteMany({
          where: {
            id: current.id,
            userId,
            refunds: { none: {} },
            debt: { is: null },
            debtPayment: { is: null },
            occurrences: { none: {} },
          },
        });
        if (deleted.count !== 1)
          throw new AppError('CONFLICT', 'The transaction has dependent records');
      }
      return present(
        await tx.assistantQuestion.update({
          where: { id },
          data: { status: 'UNDONE' },
        }),
      );
    });
  }

  return { ask, confirm, undo, context, history, clearHistory };
}

export type AssistantService = ReturnType<typeof createAssistantService>;
