import { accountRefSelect, presentAccountRef } from '../accounts/account-ref.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { RecurringOccurrence } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { lockRow } from '../../lib/row-lock.js';
import { sumMoney, toNumber } from '../../lib/money.js';
import {
  dateKey,
  daysBetween,
  parseDateKey,
  periodContaining,
  startOfToday,
  type Period,
} from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { DAY, addMs } from '../../lib/time.js';
import type { z } from 'zod';
import type { AccountService } from '../accounts/accounts.service.js';
import type { CategoryService } from '../categories/categories.service.js';
import { presentCategoryRef } from '../categories/categories.service.js';
import { OTHER_CATEGORY } from '../categories/defaults.js';
import type { TransactionService } from '../transactions/transactions.service.js';
import type {
  calendarQuery,
  createRecurringBody,
  payRecurringBody,
  updateRecurringBody,
} from './recurring.schemas.js';
import { advance, monthlyEquivalent } from './schedule.js';
import { detectRecurring, normalizeTitle } from './suggestions.js';

const MAX_CALENDAR_DAYS = 92;
const SUGGESTION_WINDOW_DAYS = 180;
const OCCURRENCES_SHOWN = 200;
const PROJECTION_LIMIT = 400;
const WEEK_DAYS = 7;

type CreateInput = z.output<typeof createRecurringBody>;
type UpdateInput = z.output<typeof updateRecurringBody>;
type PayInput = z.output<typeof payRecurringBody>;
type CalendarQuery = z.output<typeof calendarQuery>;

const COUNTED = ['PAID', 'PAID_OUTSIDE'] as const;

const include = {
  account: accountRefSelect,
  category: true,
  occurrences: { orderBy: { dueDate: 'desc' }, take: 1 },
  _count: { select: { occurrences: { where: { status: { in: [...COUNTED] } } } } },
} satisfies Prisma.RecurringPaymentInclude;

type Row = Prisma.RecurringPaymentGetPayload<{ include: typeof include }>;

function presentOccurrence(occurrence: RecurringOccurrence) {
  return {
    id: occurrence.id,
    dueDate: dateKey(occurrence.dueDate),
    status: occurrence.status,
    amount: toNumber(occurrence.amount),
    transactionId: occurrence.transactionId,
    createdAt: occurrence.createdAt.toISOString(),
  };
}

const paidCountOf = (row: Row) => row._count.occurrences;

function isFinished(row: Row) {
  return row.totalInstallments !== null && paidCountOf(row) >= row.totalInstallments;
}

function statusOf(row: Row, daysUntilDue: number) {
  if (isFinished(row)) return 'FINISHED' as const;
  if (daysUntilDue < 0) return 'OVERDUE' as const;
  return daysUntilDue <= row.remindDaysBefore ? ('DUE_SOON' as const) : ('UPCOMING' as const);
}

function presentInstallment(row: Row) {
  if (row.kind !== 'INSTALLMENT' || row.totalInstallments === null) return null;
  const paid = paidCountOf(row);
  const remaining = Math.max(0, row.totalInstallments - paid);
  return {
    paidCount: paid,
    remainingCount: remaining,
    remainingAmount: remaining * toNumber(row.amount),
    progressPercent: Math.min(100, Math.floor((paid * 100) / row.totalInstallments)),
  };
}

export function presentRecurring(row: Row, today: Date) {
  const daysUntilDue = daysBetween(today, row.nextDueDate);
  const last = row.occurrences[0];
  const amount = toNumber(row.amount);
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    amount,
    currency: row.currency,
    account: row.account ? presentAccountRef(row.account) : null,
    category: row.category ? presentCategoryRef(row.category) : null,
    frequency: row.frequency,
    nextDueDate: dateKey(row.nextDueDate),
    remindDaysBefore: row.remindDaysBefore,
    note: row.note,
    totalInstallments: row.totalInstallments,
    archived: row.archivedAt !== null,
    finished: isFinished(row),
    createdAt: row.createdAt.toISOString(),
    daysUntilDue,
    status: statusOf(row, daysUntilDue),
    monthlyEquivalent: monthlyEquivalent(amount, row.frequency),
    installment: presentInstallment(row),
    lastOccurrence: last ? presentOccurrence(last) : null,
  };
}

export interface Obligation {
  recurringId: string;
  name: string;
  kind: 'BILL' | 'SUBSCRIPTION' | 'INSTALLMENT';
  categoryId: string | null;
  dueDate: Date;
  amount: number;
  status: 'PAID' | 'PAID_OUTSIDE' | 'OVERDUE' | 'PENDING';
  transactionId: string | null;
}

function invalid(field: string, reason: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason });
}

interface Dependencies {
  db: Database;
  accounts: AccountService;
  categories: CategoryService;
  transactions: TransactionService;
}

export function createRecurringService({ db, accounts, categories, transactions }: Dependencies) {
  async function owned(userId: string, id: string, client: Prisma.TransactionClient = db) {
    const row = await client.recurringPayment.findFirst({ where: { id, userId }, include });
    if (!row) throw new AppError('NOT_FOUND', 'Recurring payment not found');
    return row;
  }

  async function mainCurrency(userId: string) {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    return user.currency;
  }

  async function list(userId: string, kind?: Row['kind']) {
    const currency = await mainCurrency(userId);
    const rows = await db.recurringPayment.findMany({
      where: { userId, archivedAt: null, ...(kind ? { kind } : {}) },
      include,
      orderBy: [{ nextDueDate: 'asc' }, { createdAt: 'asc' }],
    });
    const today = startOfToday();
    const items = rows.map((row) => presentRecurring(row, today));
    const live = items.filter((item) => !item.finished);
    const month = periodContaining(new Date());
    const paid = await db.recurringOccurrence.aggregate({
      where: {
        status: { in: [...COUNTED] },
        dueDate: { gte: month.start, lt: month.end },
        recurring: {
          userId,
          archivedAt: null,
          currency,
          ...(kind ? { kind } : {}),
        },
      },
      _sum: { amount: true },
      _count: true,
    });
    return {
      items,
      summary: {
        paidThisMonth: toNumber(paid._sum.amount ?? 0n),
        paidCount: paid._count,
        monthlyTotal: sumMoney(
          live.filter((item) => item.currency === currency).map((item) => item.monthlyEquivalent),
        ),
        overdueCount: live.filter((item) => item.status === 'OVERDUE').length,
        dueThisWeek: live.filter((item) => item.daysUntilDue >= 0 && item.daysUntilDue < WEEK_DAYS)
          .length,
      },
    };
  }

  /** The next payments still to make, overdue first. */
  async function upcoming(userId: string, take: number) {
    const rows = await db.recurringPayment.findMany({
      where: { userId, archivedAt: null },
      include,
      orderBy: [{ nextDueDate: 'asc' }, { createdAt: 'asc' }],
    });
    const today = startOfToday();
    return rows
      .map((row) => presentRecurring(row, today))
      .filter((item) => !item.finished)
      .slice(0, take);
  }

  async function detail(userId: string, id: string) {
    const row = await owned(userId, id);
    const occurrences = await db.recurringOccurrence.findMany({
      where: { recurringId: id },
      orderBy: { dueDate: 'desc' },
      take: OCCURRENCES_SHOWN,
    });
    return {
      recurring: presentRecurring(row, startOfToday()),
      occurrences: occurrences.map(presentOccurrence),
    };
  }

  /**
   * Every payment that belongs to `period`: the ones settled in it, and the ones still to
   * make (an overdue one counts once, in the period it is still open). A settled bill
   * belongs to the period its money left in (the date of its transaction), or its due date
   * when it was paid outside the app, so it is counted exactly once. Skipped occurrences
   * are not obligations.
   */
  async function obligations(userId: string, period: Period, currency: string) {
    const [settled, rows] = await Promise.all([
      db.recurringOccurrence.findMany({
        where: {
          status: { in: [...COUNTED] },
          recurring: { userId, currency },
          OR: [
            {
              transactionId: { not: null },
              transaction: { occurredAt: { gte: period.start, lt: period.end } },
            },
            { transactionId: null, dueDate: { gte: period.start, lt: period.end } },
          ],
        },
        include: { recurring: true },
        orderBy: { dueDate: 'asc' },
      }),
      db.recurringPayment.findMany({
        where: { userId, currency, archivedAt: null, nextDueDate: { lt: period.end } },
        include,
      }),
    ]);

    const today = startOfToday();
    const entries: Obligation[] = settled.map((occurrence) => ({
      recurringId: occurrence.recurringId,
      name: occurrence.recurring.name,
      kind: occurrence.recurring.kind,
      categoryId: occurrence.recurring.categoryId,
      dueDate: occurrence.dueDate,
      amount: toNumber(occurrence.amount),
      status: occurrence.status as 'PAID' | 'PAID_OUTSIDE',
      transactionId: occurrence.transactionId,
    }));

    for (const row of rows) {
      const remainingCount =
        row.totalInstallments === null
          ? Number.POSITIVE_INFINITY
          : Math.max(0, row.totalInstallments - paidCountOf(row));
      let due = row.nextDueDate;
      let added = 0;
      for (
        let guard = 0;
        due < period.end && added < remainingCount && guard < PROJECTION_LIMIT;
        guard += 1
      ) {
        const overdue = due < period.start;
        if (!overdue || added === 0) {
          entries.push({
            recurringId: row.id,
            name: row.name,
            kind: row.kind,
            categoryId: row.categoryId,
            dueDate: due,
            amount: toNumber(row.amount),
            status: due < today ? 'OVERDUE' : 'PENDING',
            transactionId: null,
          });
          added += 1;
        }
        due = advance(due, row.frequency, row.anchorDay);
      }
    }
    return entries.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }

  async function checkAccount(userId: string, accountId: string) {
    const account = await accounts.owned(userId, accountId);
    if (account.archivedAt) invalid('accountId', 'ARCHIVED', 'This account is archived');
    return account;
  }

  async function checkCategory(userId: string, categoryId: string) {
    const category = await categories.owned(userId, categoryId);
    if (category.kind !== 'EXPENSE') {
      invalid('categoryId', 'KIND_MISMATCH', 'Choose an expense category');
    }
    if (category.archivedAt) invalid('categoryId', 'ARCHIVED', 'This category is archived');
  }

  function checkInstallments(kind: string, total: number | null | undefined, paid: number) {
    if (kind !== 'INSTALLMENT') {
      if (total != null) {
        invalid('totalInstallments', 'NOT_ALLOWED', 'Only installments have a number of payments');
      }
      return;
    }
    if (total == null) invalid('totalInstallments', 'REQUIRED', 'How many installments in total?');
    if (total < paid) invalid('totalInstallments', 'BELOW_PAID', 'Lower than what is already paid');
  }

  async function create(userId: string, input: CreateInput) {
    const account = input.accountId ? await checkAccount(userId, input.accountId) : null;
    if (input.categoryId) await checkCategory(userId, input.categoryId);
    checkInstallments(input.kind, input.totalInstallments, 0);
    const currency = input.currency ?? account?.currency ?? (await mainCurrency(userId));
    if (account && account.currency !== currency) {
      invalid('currency', 'CURRENCY_MISMATCH', "Different from the account's currency");
    }

    const dueDate = parseDateKey(input.nextDueDate);
    const row = await db.recurringPayment.create({
      data: {
        userId,
        kind: input.kind,
        name: input.name,
        amount: BigInt(input.amount),
        currency,
        accountId: input.accountId ?? null,
        categoryId: input.categoryId ?? null,
        frequency: input.frequency,
        nextDueDate: dueDate,
        anchorDay: Number(input.nextDueDate.slice(8, 10)),
        remindDaysBefore: input.remindDaysBefore,
        note: input.note || null,
        totalInstallments: input.totalInstallments ?? null,
      },
      include,
    });
    return presentRecurring(row, startOfToday());
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'RecurringPayment', id);
      const current = await owned(userId, id, tx);
      const account = input.accountId ? await checkAccount(userId, input.accountId) : null;
      if (input.categoryId) await checkCategory(userId, input.categoryId);
      if (input.totalInstallments !== undefined || current.kind === 'INSTALLMENT') {
        checkInstallments(
          current.kind,
          input.totalInstallments === undefined
            ? current.totalInstallments
            : input.totalInstallments,
          paidCountOf(current),
        );
      }

      const currency = input.currency ?? account?.currency ?? current.currency;
      if (
        currency !== current.currency &&
        (await tx.recurringOccurrence.count({ where: { recurringId: id } }))
      ) {
        invalid('currency', 'HAS_HISTORY', 'A payment with history must keep its currency');
      }
      const effectiveAccount = input.accountId === undefined ? current.account : account;
      if (effectiveAccount && effectiveAccount.currency !== currency) {
        invalid('currency', 'CURRENCY_MISMATCH', "Different from the account's currency");
      }

      const { archived, amount, nextDueDate, note, ...rest } = input;
      const row = await tx.recurringPayment.update({
        where: { id },
        data: {
          ...rest,
          currency,
          ...(amount === undefined ? {} : { amount: BigInt(amount) }),
          ...(note === undefined ? {} : { note: note || null }),
          ...(nextDueDate === undefined
            ? {}
            : {
                nextDueDate: parseDateKey(nextDueDate),
                anchorDay: Number(nextDueDate.slice(8, 10)),
              }),
          ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
        },
        include,
      });
      return presentRecurring(row, startOfToday());
    });
  }

  async function remove(userId: string, id: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'RecurringPayment', id);
      await owned(userId, id, tx);
      await tx.recurringPayment.delete({ where: { id } });
    });
  }

  function assertActionable(row: Row) {
    if (row.archivedAt) throw new AppError('CONFLICT', 'This payment is archived');
    if (isFinished(row)) throw new AppError('CONFLICT', 'This installment plan is finished');
  }

  /** Records what happened to the current due date and moves on to the next one. */
  async function settle(
    tx: Prisma.TransactionClient,
    row: Row,
    status: RecurringOccurrence['status'],
    amount: bigint,
    transactionId: string | null,
  ) {
    const dueDate = row.nextDueDate;
    try {
      await tx.recurringPayment.update({
        where: { id: row.id },
        data: { nextDueDate: advance(dueDate, row.frequency, row.anchorDay) },
      });
      return await tx.recurringOccurrence.create({
        data: { recurringId: row.id, dueDate, status, amount, transactionId },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError('CONFLICT', 'This due date was already settled');
      }
      throw error;
    }
  }

  async function outcome(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    occurrence: RecurringOccurrence | null,
    transactionId: string | null = null,
  ) {
    const row = await owned(userId, id, tx);
    const transaction = transactionId
      ? await transactions.getUnrestricted(userId, transactionId, tx)
      : null;
    return {
      recurring: presentRecurring(row, startOfToday()),
      occurrence: occurrence ? presentOccurrence(occurrence) : null,
      transaction,
    };
  }

  async function withCurrentPayment<T>(
    userId: string,
    id: string,
    work: (tx: Prisma.TransactionClient, row: Row) => Promise<T>,
  ) {
    const observed = await owned(userId, id);
    return db.$transaction(async (tx) => {
      await lockRow(tx, 'RecurringPayment', id);
      const row = await owned(userId, id, tx);
      if (
        row.updatedAt.getTime() !== observed.updatedAt.getTime() ||
        row.nextDueDate.getTime() !== observed.nextDueDate.getTime()
      ) {
        throw new AppError('CONFLICT', 'This payment just changed');
      }
      return work(tx, row);
    });
  }

  async function pay(userId: string, id: string, input: PayInput) {
    return withCurrentPayment(userId, id, async (tx, row) => {
      assertActionable(row);
      const accountId = input.accountId ?? row.accountId;
      if (!accountId) invalid('accountId', 'REQUIRED', 'Choose the account you paid from');
      const account = await checkAccount(userId, accountId);
      if (account.currency !== row.currency) {
        invalid('accountId', 'CURRENCY_MISMATCH', `Pay this from a ${row.currency} account`);
      }

      const amount = input.amount ?? toNumber(row.amount);
      const category = row.categoryId
        ? null
        : await categories.byKey(userId, OTHER_CATEGORY.EXPENSE);
      const created = await transactions.create(
        userId,
        {
          type: 'EXPENSE',
          accountId,
          amount,
          categoryId: row.categoryId ?? category?.id ?? null,
          title: row.name,
          ...(category ? { note: row.name } : {}),
          ...(input.occurredAt ? { occurredAt: input.occurredAt } : {}),
        },
        tx,
      );
      const occurrence = await settle(tx, row, 'PAID', BigInt(amount), created.id);
      return outcome(tx, userId, id, occurrence, created.id);
    });
  }

  async function markOutside(userId: string, id: string) {
    return withCurrentPayment(userId, id, async (tx, row) => {
      assertActionable(row);
      return outcome(tx, userId, id, await settle(tx, row, 'PAID_OUTSIDE', row.amount, null));
    });
  }

  async function skip(userId: string, id: string) {
    return withCurrentPayment(userId, id, async (tx, row) => {
      assertActionable(row);
      return outcome(tx, userId, id, await settle(tx, row, 'SKIPPED', row.amount, null));
    });
  }

  async function undo(userId: string, id: string) {
    return withCurrentPayment(userId, id, async (tx, row) => {
      const last = await tx.recurringOccurrence.findFirst({
        where: { recurringId: id },
        orderBy: { dueDate: 'desc' },
      });
      if (!last) throw new AppError('CONFLICT', 'Nothing to undo');
      if (
        advance(last.dueDate, row.frequency, row.anchorDay).getTime() !== row.nextDueDate.getTime()
      ) {
        throw new AppError('CONFLICT', 'The schedule changed after this payment');
      }
      if (last.transactionId) {
        await lockRow(tx, 'Transaction', last.transactionId);
        if (await tx.transaction.count({ where: { refundOfId: last.transactionId } })) {
          throw new AppError('CONFLICT', 'This payment has refunds and cannot be undone');
        }
        await tx.transaction.deleteMany({ where: { id: last.transactionId, userId } });
      }
      await tx.recurringOccurrence.delete({ where: { id: last.id } });
      await tx.recurringPayment.update({ where: { id }, data: { nextDueDate: last.dueDate } });
      return outcome(tx, userId, id, null);
    });
  }

  async function calendar(userId: string, query: CalendarQuery) {
    const from = parseDateKey(query.from);
    const to = parseDateKey(query.to);
    const span = daysBetween(from, to);
    if (span < 0) invalid('to', 'BEFORE_FROM', 'The end comes before the start');
    if (span > MAX_CALENDAR_DAYS) {
      invalid('to', 'WINDOW_TOO_LARGE', `Ask for at most ${MAX_CALENDAR_DAYS} days at a time`);
    }

    const rows = await db.recurringPayment.findMany({
      where: { userId, archivedAt: null },
      include,
    });
    const items = [];
    for (const row of rows.filter((entry) => !isFinished(entry))) {
      const remaining = presentInstallment(row)?.remainingCount ?? PROJECTION_LIMIT;
      let date = row.nextDueDate;
      for (let step = 0; step < Math.min(remaining, PROJECTION_LIMIT) && date <= to; step++) {
        if (date >= from) {
          items.push({
            date: dateKey(date),
            recurring: { id: row.id, kind: row.kind, name: row.name },
            amount: toNumber(row.amount),
            currency: row.currency,
          });
        }
        date = advance(date, row.frequency, row.anchorDay);
      }
    }
    items.sort(
      (a, b) => a.date.localeCompare(b.date) || a.recurring.name.localeCompare(b.recurring.name),
    );
    return { items };
  }

  async function suggestions(userId: string) {
    const since = addMs(new Date(), -SUGGESTION_WINDOW_DAYS * DAY);
    const [rows, existing] = await Promise.all([
      db.transaction.findMany({
        where: { userId, type: 'EXPENSE', title: { not: null }, occurredAt: { gte: since } },
        select: {
          title: true,
          amount: true,
          accountId: true,
          categoryId: true,
          occurredAt: true,
          account: { select: { currency: true } },
        },
      }),
      db.recurringPayment.findMany({
        where: { userId, archivedAt: null },
        select: { name: true, currency: true },
      }),
    ]);
    const payments = rows.flatMap((row) =>
      row.title?.trim()
        ? [
            {
              title: row.title,
              amount: toNumber(row.amount),
              currency: row.account.currency,
              accountId: row.accountId,
              categoryId: row.categoryId,
              occurredAt: row.occurredAt,
            },
          ]
        : [],
    );
    return {
      items: detectRecurring(
        payments,
        new Set(existing.map((entry) => normalizeTitle(entry.name))),
      ),
    };
  }

  /** What is still owed on each running installment plan, for net worth. */
  async function installmentBalances(userId: string, currency: string) {
    const rows = await db.recurringPayment.findMany({
      where: {
        userId,
        kind: 'INSTALLMENT',
        archivedAt: null,
        currency,
        totalInstallments: { not: null },
      },
      include,
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((row) => {
      const installment = presentInstallment(row);
      return installment && installment.remainingCount > 0
        ? [
            {
              id: row.id,
              name: row.name,
              remainingAmount: installment.remainingAmount,
              paidCount: installment.paidCount,
              totalCount: row.totalInstallments ?? 0,
              remainingCount: installment.remainingCount,
              nextDueDate: row.nextDueDate,
            },
          ]
        : [];
    });
  }

  return {
    list,
    upcoming,
    detail,
    create,
    update,
    remove,
    pay,
    markOutside,
    skip,
    undo,
    calendar,
    suggestions,
    obligations,
    installmentBalances,
  };
}

export type RecurringService = ReturnType<typeof createRecurringService>;
