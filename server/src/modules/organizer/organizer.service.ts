import type { Prisma, Task } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import type { z } from 'zod';
import type { createTaskBody, updateTaskBody } from './organizer.schemas.js';
import type { PlanService } from '../plan/plan.service.js';

type CreateInput = z.output<typeof createTaskBody>;
type UpdateInput = z.output<typeof updateTaskBody>;

function validate(
  kind: Task['kind'],
  dueAt: Date | null,
  amount: bigint | null,
  currency: string | null,
) {
  if (kind === 'APPOINTMENT' && !dueAt) {
    throw new AppError('VALIDATION_FAILED', 'An appointment needs a date', {
      field: 'dueAt',
      reason: 'REQUIRED',
    });
  }
  if ((amount === null) !== (currency === null)) {
    throw new AppError('VALIDATION_FAILED', 'Amount and currency must be supplied together', {
      field: 'amount',
      reason: 'REQUIRED',
    });
  }
}

function present(row: Task) {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    dueAt: row.dueAt?.toISOString() ?? null,
    priority: row.priority,
    completed: row.completed,
    amount: row.amount === null ? null : toNumber(row.amount),
    currency: row.currency,
    reserved: row.reservedAt !== null,
    remindAt: row.remindAt?.toISOString() ?? null,
  };
}

export function createOrganizerService(db: Database, plan: PlanService) {
  async function createIn(tx: Prisma.TransactionClient, userId: string, input: CreateInput) {
    const dueAt = input.dueAt ? new Date(input.dueAt) : null;
    const amount = input.amount == null ? null : BigInt(input.amount);
    const currency = input.currency ?? null;
    validate(input.kind, dueAt, amount, currency);
    return present(
      await tx.task.create({
        data: {
          userId,
          title: input.title,
          kind: input.kind,
          priority: input.priority,
          completed: input.completed,
          dueAt,
          amount,
          currency,
        },
      }),
    );
  }
  return {
    createIn,
    async list(userId: string) {
      const rows = await db.task.findMany({
        where: { userId },
        orderBy: [
          { completed: 'asc' },
          { dueAt: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
      });
      return { items: rows.map(present) };
    },
    async create(userId: string, input: CreateInput) {
      return db.$transaction((tx) => createIn(tx, userId, input));
    },
    async update(userId: string, id: string, input: UpdateInput) {
      return db.$transaction(async (tx) => {
        await lockRow(tx, 'Task', id);
        const row = await tx.task.findFirst({ where: { id, userId } });
        if (!row) throw new AppError('NOT_FOUND', 'Task not found');
        const dueAt =
          input.dueAt === undefined
            ? row.dueAt
            : input.dueAt === null
              ? null
              : new Date(input.dueAt);
        const amount =
          input.amount === undefined
            ? row.amount
            : input.amount === null
              ? null
              : BigInt(input.amount);
        const currency = input.currency === undefined ? row.currency : input.currency;
        const kind = input.kind ?? row.kind;
        validate(kind, dueAt, amount, currency);
        return present(
          await tx.task.update({
            where: { id },
            data: {
              title: input.title ?? row.title,
              kind,
              dueAt,
              amount,
              currency,
              priority: input.priority ?? row.priority,
              completed: input.completed ?? row.completed,
              reservedAt:
                input.completed ||
                input.kind !== undefined ||
                input.dueAt !== undefined ||
                input.amount !== undefined ||
                input.currency !== undefined
                  ? null
                  : row.reservedAt,
              remindAt: input.completed || input.dueAt !== undefined ? null : row.remindAt,
            },
          }),
        );
      });
    },
    async reserve(userId: string, id: string, reserved: boolean) {
      return db.$transaction(async (tx) => {
        await lockRow(tx, 'User', userId);
        await lockRow(tx, 'Task', id);
        const row = await tx.task.findFirst({ where: { id, userId } });
        if (!row) throw new AppError('NOT_FOUND', 'Task not found');
        if (!reserved)
          return present(await tx.task.update({ where: { id }, data: { reservedAt: null } }));
        if (row.reservedAt) return present(row);
        const safe = await plan.todaySafeToSpend(userId);
        if (
          row.completed ||
          row.kind !== 'APPOINTMENT' ||
          !row.amount ||
          !row.dueAt ||
          row.currency !== safe.currency ||
          row.dueAt < new Date(safe.period.start) ||
          row.dueAt >= new Date(safe.period.end)
        ) {
          throw new AppError(
            'VALIDATION_FAILED',
            'Only a current-period appointment in your currency can be reserved',
          );
        }
        if (toNumber(row.amount) > safe.inputs.remaining) {
          throw new AppError('CONFLICT', 'Not enough available funds to reserve this amount');
        }
        return present(await tx.task.update({ where: { id }, data: { reservedAt: new Date() } }));
      });
    },
    async reminder(userId: string, id: string, value: string | null) {
      return db.$transaction(async (tx) => {
        await lockRow(tx, 'Task', id);
        const row = await tx.task.findFirst({ where: { id, userId } });
        if (!row) throw new AppError('NOT_FOUND', 'Task not found');
        const remindAt = value ? new Date(value) : null;
        if (
          remindAt &&
          (row.completed || !row.dueAt || remindAt <= new Date() || remindAt > row.dueAt)
        ) {
          throw new AppError(
            'VALIDATION_FAILED',
            'Reminder must be in the future and no later than the due date',
          );
        }
        return present(await tx.task.update({ where: { id }, data: { remindAt } }));
      });
    },
    async remove(userId: string, id: string) {
      const result = await db.task.deleteMany({ where: { id, userId } });
      if (!result.count) throw new AppError('NOT_FOUND', 'Task not found');
    },
  };
}

export type OrganizerService = ReturnType<typeof createOrganizerService>;
