import { z } from 'zod';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import type { DebtService } from '../debts/debts.service.js';
import type { OrganizerService } from '../organizer/organizer.service.js';
import { createTaskBody } from '../organizer/organizer.schemas.js';
import { parseTelegramExpense } from './expense.js';

const uuid = z.uuid();
const amount = z.number().int().positive();
const account = z.object({ id: uuid, name: z.string(), currency: z.string() });
const debtFields = {
  account: account.nullable(),
  currency: z.string(),
  title: z.string(),
  amount,
  direction: z.enum(['LENT', 'BORROWED']),
};
const payloadSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('DEBT'),
    ...debtFields,
    personId: uuid,
    personName: z.string(),
  }),
  z.object({
    kind: z.literal('REPAY'),
    ...debtFields,
    debtId: uuid,
    personName: z.string(),
    remaining: amount,
    ownShare: z.boolean(),
  }),
  z.object({
    kind: z.literal('TASK'),
    title: z.string(),
    taskKind: z.enum(['TASK', 'APPOINTMENT']),
    dueAt: z.string().nullable(),
  }),
]);
type Payload = z.infer<typeof payloadSchema>;
type Account = NonNullable<Extract<Payload, { kind: 'DEBT' }>['account']>;

const money = (value: number, currency: string) =>
  `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')} ${currency}`;
const directionText = (direction: 'LENT' | 'BORROWED') =>
  direction === 'LENT' ? 'لي عند الشخص' : 'عليّ للشخص';
const parseAmount = (value: string) =>
  /^[0-9٠-٩۰-۹]+(?:[.٫][0-9٠-٩۰-۹]{1,2})?$/.test(value.trim())
    ? parseTelegramExpense(`مبلغ ${value.trim()} حساب`)?.amount
    : undefined;

export function createTelegramActions(
  db: Database,
  debts: DebtService,
  organizer: OrganizerService,
  send: (chatId: string, text: string) => Promise<void>,
) {
  async function resolveAccount(userId: string, name: string): Promise<Account | null | undefined> {
    if (name === '-') return null;
    const matches = await db.account.findMany({
      where: { userId, archivedAt: null, name: { equals: name, mode: 'insensitive' } },
      select: { id: true, name: true, currency: true },
      take: 2,
    });
    return matches.length === 1 ? matches[0] : undefined;
  }

  async function ownShare(debtId: string) {
    return Boolean(
      await db.splitParticipant.findFirst({
        where: { debtId, isMe: true },
        select: { id: true },
      }),
    );
  }

  async function propose(userId: string, input: string, chatId: string) {
    const command = /^\/(debt|repay|task|appointment)(?:\s|$)/i.exec(input)?.[1]?.toLowerCase();
    if (!command) return false;
    const fields = input
      .replace(/^\/\S+\s*/, '')
      .split('|')
      .map((part) => part.trim());
    const invalid = async () => {
      await send(
        chatId,
        'الصيغ: /debt lent أو borrowed | اسم الشخص | المبلغ | اسم الحساب أو - | وصف، /repay رقم الدين | المبلغ | اسم الحساب أو -، /task عنوان | تاريخ اختياري، /appointment عنوان | تاريخ مع فرق التوقيت مثل 2026-12-20T10:00:00+02:00.',
      );
      return true;
    };
    let payload: Payload;
    if (command === 'task' || command === 'appointment') {
      const [title, dueAt] = fields;
      if (!title || fields.length > 2 || (command === 'appointment' && !dueAt)) return invalid();
      const parsed = createTaskBody.safeParse({
        title,
        kind: command === 'task' ? 'TASK' : 'APPOINTMENT',
        dueAt: dueAt || null,
      });
      if (!parsed.success) return invalid();
      payload = {
        kind: 'TASK',
        title: parsed.data.title,
        taskKind: parsed.data.kind,
        dueAt: parsed.data.dueAt ?? null,
      };
    } else {
      const [first, second, third, fourth, fifth] = fields;
      if (command === 'debt') {
        if (
          fields.length !== 5 ||
          !first ||
          !second ||
          !third ||
          !fourth ||
          !fifth ||
          !['lent', 'borrowed'].includes(first.toLowerCase()) ||
          fifth.length > 60
        )
          return invalid();
        const value = parseAmount(third);
        const selected = await resolveAccount(userId, fourth);
        const people = await db.person.findMany({
          where: { userId, archivedAt: null, name: { equals: second, mode: 'insensitive' } },
          select: { id: true, name: true },
          take: 2,
        });
        if (!value || selected === undefined || people.length !== 1 || !people[0]) return invalid();
        const user = await db.user.findUniqueOrThrow({
          where: { id: userId },
          select: { currency: true },
        });
        payload = {
          kind: 'DEBT',
          direction: first.toLowerCase() === 'lent' ? 'LENT' : 'BORROWED',
          personId: people[0].id,
          personName: people[0].name,
          amount: Number(value),
          account: selected,
          currency: selected?.currency ?? user.currency,
          title: fifth,
        };
      } else {
        if (fields.length !== 3 || !first || !uuid.safeParse(first).success || !second || !third)
          return invalid();
        const value = parseAmount(second);
        const selected = await resolveAccount(userId, third);
        const row = await db.debt.findFirst({ where: { id: first, userId }, select: { id: true } });
        if (!value || selected === undefined || !row) return invalid();
        const debt = await debts.get(userId, row.id);
        if (Number(value) > debt.remaining || (selected && selected.currency !== debt.currency))
          return invalid();
        payload = {
          kind: 'REPAY',
          debtId: debt.id,
          personName: debt.person.name,
          title: debt.title,
          direction: debt.direction,
          currency: debt.currency,
          amount: Number(value),
          remaining: debt.remaining,
          account: selected,
          ownShare: await ownShare(debt.id),
        };
      }
    }
    const action = await db.telegramAction.create({
      data: { userId, kind: payload.kind, payload, expiresAt: new Date(Date.now() + 600_000) },
    });
    const description =
      payload.kind === 'TASK'
        ? `${payload.taskKind === 'TASK' ? 'مهمة' : 'موعد'}: ${payload.title}، ${payload.dueAt ?? 'بدون تاريخ'}`
        : `${payload.kind === 'DEBT' ? 'دين' : 'سداد دين'}: ${payload.title}، ${directionText(payload.direction)} ${payload.personName}، ${money(payload.amount, payload.currency)}، ${payload.account ? `حساب ${payload.account.name}` : 'بدون حركة حساب'}${payload.kind === 'REPAY' ? `، المتبقي قبل السداد ${money(payload.remaining, payload.currency)}${payload.ownShare && payload.direction === 'BORROWED' && payload.account ? '، يسجل كمصروف' : ''}` : ''}`;
    await send(chatId, `راجع ${description}. للتأكيد خلال 10 دقايق اكتب /confirm ${action.id}`);
    return true;
  }

  async function confirm(userId: string, id: string, chatId: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      const connection = await tx.telegramConnection.findFirst({
        where: { userId, chatId, user: { status: 'ACTIVE' } },
      });
      if (!connection) return 'unavailable' as const;
      const action = await tx.telegramAction.findFirst({ where: { id, userId } });
      if (!action) return 'missing' as const;
      if (action.confirmedAt) return 'confirmed' as const;
      if (action.expiresAt <= new Date()) return 'missing' as const;
      const parsed = payloadSchema.safeParse(action.payload);
      if (!parsed.success || parsed.data.kind !== action.kind) return 'missing' as const;
      const p = parsed.data;
      let resultId: string;
      let undoVersion: string | null = null;
      if (p.kind === 'TASK') {
        const input = createTaskBody.parse({ title: p.title, kind: p.taskKind, dueAt: p.dueAt });
        const task = await organizer.createIn(tx, userId, input);
        resultId = task.id;
        const row = await tx.task.findUniqueOrThrow({
          where: { id: task.id },
          select: { updatedAt: true },
        });
        undoVersion = row.updatedAt.toISOString();
      } else {
        if (p.kind === 'REPAY') await lockRow(tx, 'Debt', p.debtId);
        if (p.account) {
          await lockRow(tx, 'Account', p.account.id);
          const current = await tx.account.findFirst({
            where: {
              id: p.account.id,
              userId,
              archivedAt: null,
              currency: p.currency,
              name: p.account.name,
            },
          });
          if (!current) return 'changed' as const;
        }
        if (p.kind === 'DEBT') {
          const person = await tx.person.findFirst({
            where: { id: p.personId, userId, archivedAt: null, name: p.personName },
          });
          if (!person) return 'changed' as const;
          if (!p.account) {
            const user = await tx.user.findUniqueOrThrow({
              where: { id: userId },
              select: { currency: true },
            });
            if (user.currency !== p.currency) return 'changed' as const;
          }
          const debt = await debts.recordIn(tx, userId, {
            personId: p.personId,
            direction: p.direction,
            amount: p.amount,
            currency: p.currency,
            title: p.title,
            accountId: p.account?.id ?? null,
          });
          resultId = debt.id;
        } else {
          const debt = await tx.debt.findFirst({
            where: { id: p.debtId, userId },
            include: { person: true, payments: { select: { amount: true } } },
          });
          if (
            !debt ||
            debt.title !== p.title ||
            debt.direction !== p.direction ||
            debt.currency !== p.currency ||
            debt.person.name !== p.personName ||
            debt.amount - debt.payments.reduce((sum, payment) => sum + payment.amount, 0n) !==
              BigInt(p.remaining)
          ) {
            return 'changed' as const;
          }
          const split = Boolean(
            await tx.splitParticipant.findFirst({ where: { debtId: p.debtId, isMe: true } }),
          );
          if (split !== p.ownShare) return 'changed' as const;
          const payment = await debts.payIn(tx, userId, p.debtId, {
            amount: p.amount,
            accountId: p.account?.id ?? null,
          });
          resultId = payment.id;
        }
      }
      await tx.telegramAction.update({
        where: { id },
        data: { resultId, confirmedAt: new Date(), undoVersion },
      });
      return 'saved' as const;
    });
  }

  async function undo(userId: string, id: string, chatId: string) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      if (
        !(await tx.telegramConnection.findFirst({
          where: { userId, chatId, user: { status: 'ACTIVE' } },
        }))
      )
        return false;
      const action = await tx.telegramAction.findFirst({ where: { id, userId, kind: 'TASK' } });
      if (
        !action?.resultId ||
        !action.confirmedAt ||
        !action.undoVersion ||
        Date.now() - action.confirmedAt.getTime() > 600_000
      )
        return false;
      await lockRow(tx, 'Task', action.resultId);
      const task = await tx.task.findFirst({ where: { id: action.resultId, userId } });
      const payload = payloadSchema.safeParse(action.payload);
      if (!payload.success || payload.data.kind !== 'TASK') return false;
      const original = payload.data;
      if (
        !task ||
        task.updatedAt.toISOString() !== action.undoVersion ||
        task.title !== original.title ||
        task.kind !== original.taskKind ||
        (task.dueAt?.getTime() ?? null) !==
          (original.dueAt ? new Date(original.dueAt).getTime() : null) ||
        task.priority !== 'NORMAL' ||
        task.amount !== null ||
        task.currency !== null ||
        task.reservedAt ||
        task.remindAt ||
        task.completed
      )
        return false;
      await tx.task.delete({ where: { id: task.id } });
      await tx.telegramAction.update({ where: { id }, data: { undoVersion: null } });
      return true;
    });
  }

  return { propose, confirm, undo };
}
