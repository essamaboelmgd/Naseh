import { accountRefSelect, presentAccountRef } from '../accounts/account-ref.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import { lockRow } from '../../lib/row-lock.js';
import { addLocalDays, daysBetween, parseDateKey, startOfToday } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import { DAY } from '../../lib/time.js';
import type { z } from 'zod';
import type { AccountService } from '../accounts/accounts.service.js';
import { OTHER_CATEGORY } from '../categories/defaults.js';
import type { PeopleService } from '../people/people.service.js';
import type {
  createDebtBody,
  listDebtsQuery,
  payDebtBody,
  updateDebtBody,
  updatePaymentBody,
} from './debts.schemas.js';
import { outstandingByCurrency, paidOf, remainingOf, type DebtDirection } from './ledger.js';

type Client = Prisma.TransactionClient;
type CreateInput = z.output<typeof createDebtBody>;
type UpdateInput = z.output<typeof updateDebtBody>;
type PayInput = z.output<typeof payDebtBody>;
type PaymentChanges = z.output<typeof updatePaymentBody>;
type ListQuery = z.output<typeof listDebtsQuery>;

const HIGH_DEBT_SHARE_PERCENT = 50;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const include = {
  person: { select: { id: true, name: true } },
  account: accountRefSelect,
  payments: {
    orderBy: [{ occurredAt: 'asc' }, { createdAt: 'asc' }],
    include: { account: accountRefSelect },
  },
} satisfies Prisma.DebtInclude;

type Row = Prisma.DebtGetPayload<{ include: typeof include }>;

/** What a debt-created transaction is: money out when lending or repaying, in otherwise. */
const movementType = (direction: DebtDirection, isPayment: boolean) =>
  (direction === 'LENT') === isPayment ? ('DEBT_IN' as const) : ('DEBT_OUT' as const);

function invalid(field: string, reason: string, message: string, extra = {}): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason, ...extra });
}

/** A bare date means the whole day: it is overdue only once the next day starts. */
function parseDue(value: string | null | undefined): Date | null | undefined {
  if (value === undefined || value === null) return value;
  if (!DATE_ONLY.test(value)) return new Date(value);
  return new Date(addLocalDays(parseDateKey(value), 1).getTime() - 1);
}

function statusOf(row: Row, now: Date) {
  const remaining = remainingOf(row);
  if (remaining === 0n) return 'SETTLED' as const;
  if (row.dueAt && row.dueAt < now) return 'OVERDUE' as const;
  return paidOf(row) > 0n ? ('PARTIAL' as const) : ('OPEN' as const);
}

function presentPayment(payment: Row['payments'][number]) {
  return {
    id: payment.id,
    amount: toNumber(payment.amount),
    occurredAt: payment.occurredAt.toISOString(),
    account: payment.account ? presentAccountRef(payment.account) : null,
    transactionId: payment.transactionId,
    note: payment.note,
    createdAt: payment.createdAt.toISOString(),
  };
}

function present(row: Row, now: Date) {
  return {
    id: row.id,
    person: row.person,
    direction: row.direction,
    amount: toNumber(row.amount),
    currency: row.currency,
    title: row.title,
    note: row.note,
    occurredAt: row.occurredAt.toISOString(),
    dueAt: row.dueAt?.toISOString() ?? null,
    account: row.account ? presentAccountRef(row.account) : null,
    transactionId: row.transactionId,
    groupName: row.groupName,
    includeInNetWorth: row.includeInNetWorth,
    paid: toNumber(paidOf(row)),
    remaining: toNumber(remainingOf(row)),
    status: statusOf(row, now),
    daysUntilDue: row.dueAt ? daysBetween(startOfToday(now), startOfToday(row.dueAt)) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

interface Dependencies {
  db: Database;
  people: PeopleService;
  accounts: AccountService;
}

export function createDebtService({ db, people, accounts }: Dependencies) {
  async function ownedRow(client: Client, userId: string, id: string) {
    const row = await client.debt.findFirst({ where: { id, userId }, include });
    if (!row) throw new AppError('NOT_FOUND', 'Debt not found');
    return row;
  }

  async function mainCurrency(client: Client | Database, userId: string) {
    const user = await client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    return user.currency;
  }

  async function usableAccount(
    client: Client,
    userId: string,
    accountId: string,
    currency?: string,
  ) {
    const account = await client.account.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new AppError('NOT_FOUND', 'Account not found');
    if (account.archivedAt) invalid('accountId', 'ARCHIVED', 'This account is archived');
    if (currency && account.currency !== currency) {
      invalid('accountId', 'CURRENCY_MISMATCH', 'The account is in a different currency', {
        accountCurrency: account.currency,
        currency,
      });
    }
    return account;
  }

  function assertNotFuture(field: string, date: Date) {
    if (date.getTime() > Date.now() + DAY) {
      invalid(field, 'FUTURE_DATE', 'This date cannot be in the future');
    }
  }

  /** Records a debt, and the DEBT_OUT / DEBT_IN row that moved the account when there is one. */
  async function recordIn(client: Client, userId: string, input: CreateInput) {
    const person = await client.person.findFirst({ where: { id: input.personId, userId } });
    if (!person) throw new AppError('NOT_FOUND', 'Person not found');
    const account = input.accountId
      ? await usableAccount(client, userId, input.accountId, input.currency)
      : null;
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    assertNotFuture('occurredAt', occurredAt);

    const transaction = account
      ? await client.transaction.create({
          data: {
            userId,
            type: movementType(input.direction, false),
            accountId: account.id,
            amount: BigInt(input.amount),
            title: input.title,
            note: input.note || null,
            occurredAt,
          },
        })
      : null;

    return client.debt.create({
      data: {
        userId,
        personId: person.id,
        direction: input.direction,
        amount: BigInt(input.amount),
        currency: input.currency ?? account?.currency ?? (await mainCurrency(client, userId)),
        title: input.title,
        note: input.note || null,
        occurredAt,
        dueAt: parseDue(input.dueAt) ?? null,
        accountId: account?.id ?? null,
        transactionId: transaction?.id ?? null,
        groupName: input.groupName || null,
        includeInNetWorth: input.includeInNetWorth ?? true,
      },
      include,
    });
  }

  interface Movement {
    accountId: string;
    amount: bigint;
    occurredAt: Date;
    note: string | null;
  }

  /**
   * The account movement of a payment. Repaying the user's own share of a bill someone else
   * paid is spending, so that payment is an expense, not a debt move.
   */
  async function recordMovement(client: Client, userId: string, debt: Row, movement: Movement) {
    const ownShare =
      debt.direction === 'BORROWED'
        ? await client.splitParticipant.findFirst({
            where: { debtId: debt.id, isMe: true },
            select: { split: { select: { categoryId: true } } },
          })
        : null;
    const fallback =
      ownShare && !ownShare.split.categoryId
        ? await client.category.findFirst({ where: { userId, key: OTHER_CATEGORY.EXPENSE } })
        : null;
    return client.transaction.create({
      data: {
        ...movement,
        userId,
        type: ownShare ? 'EXPENSE' : movementType(debt.direction, true),
        title: debt.title,
        note: movement.note ?? (fallback ? debt.title : null),
        categoryId: ownShare ? (ownShare.split.categoryId ?? fallback?.id ?? null) : null,
      },
    });
  }

  function assertWithinRemaining(amount: bigint, remaining: bigint) {
    if (amount > remaining) {
      invalid('amount', 'ABOVE_REMAINING', 'More than what is left to pay', {
        max: toNumber(remaining),
      });
    }
  }

  /** Adds one payment. Without an amount it pays what is left. */
  async function payIn(client: Client, userId: string, debtId: string, input: PayInput) {
    await ownedRow(client, userId, debtId);
    await lockRow(client, 'Debt', debtId);
    const debt = await ownedRow(client, userId, debtId);
    const remaining = remainingOf(debt);
    if (remaining === 0n) throw new AppError('CONFLICT', 'This debt is already settled');
    const amount = input.amount === undefined ? remaining : BigInt(input.amount);
    assertWithinRemaining(amount, remaining);
    const account = input.accountId
      ? await usableAccount(client, userId, input.accountId, debt.currency)
      : null;
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    assertNotFuture('occurredAt', occurredAt);

    const note = input.note || null;
    const transaction = account
      ? await recordMovement(client, userId, debt, {
          accountId: account.id,
          amount,
          occurredAt,
          note,
        })
      : null;
    return client.debtPayment.create({
      data: {
        debtId,
        amount,
        occurredAt,
        accountId: account?.id ?? null,
        transactionId: transaction?.id ?? null,
        note,
      },
    });
  }

  /** Brings the movement of a payment in line with it; returns the id of the movement, if any. */
  async function syncMovement(
    client: Client,
    userId: string,
    debt: Row,
    transactionId: string | null,
    changes: Omit<Movement, 'accountId'> & { accountId: string | null; noteChanged: boolean },
  ) {
    const { accountId, noteChanged, ...movement } = changes;
    if (!transactionId) {
      if (!accountId) return null;
      return (await recordMovement(client, userId, debt, { ...movement, accountId })).id;
    }
    await lockRow(client, 'Transaction', transactionId);
    const current = await client.transaction.findUniqueOrThrow({
      where: { id: transactionId },
      include: { refunds: { select: { amount: true } }, category: { select: { key: true } } },
    });
    const refunded = current.refunds.reduce((sum, refund) => sum + refund.amount, 0n);
    if (current.refunds.length > 0 && accountId !== current.accountId) {
      invalid('accountId', 'NOT_EDITABLE', 'A payment with refunds must keep its account');
    }
    if (movement.amount < refunded) {
      invalid('amount', 'BELOW_REFUNDED', 'Lower than what was already refunded');
    }
    if (!accountId) {
      await client.transaction.delete({ where: { id: transactionId } });
      return null;
    }
    const { note, ...moved } = movement;
    const needsNote = current.category?.key === OTHER_CATEGORY.EXPENSE;
    await client.transaction.update({
      where: { id: transactionId },
      data: {
        ...moved,
        accountId,
        ...(noteChanged ? { note: note ?? (needsNote ? debt.title : null) } : {}),
      },
    });
    return transactionId;
  }

  /** A bill split reads who paid from the debts, so a debt leaves its last word before it goes. */
  async function keepSplitState(
    client: Client,
    rows: readonly { id: string; amount: bigint; payments: { amount: bigint }[] }[],
  ) {
    const paid = rows.filter((row) => remainingOf(row) <= 0n).map((row) => row.id);
    const unpaid = rows.map((row) => row.id).filter((id) => !paid.includes(id));
    await client.splitParticipant.updateMany({
      where: { debtId: { in: unpaid } },
      data: { settledAt: null },
    });
    await client.splitParticipant.updateMany({
      where: { debtId: { in: paid }, settledAt: null },
      data: { settledAt: new Date() },
    });
  }

  /** Deletes debts and the transaction that created them; refuses while payments moved money. */
  async function removeIn(client: Client, userId: string, ids: readonly string[]) {
    const rows = await client.debt.findMany({
      where: { userId, id: { in: [...ids] } },
      select: {
        id: true,
        amount: true,
        transactionId: true,
        payments: { select: { amount: true, transactionId: true } },
      },
    });
    const received = rows.reduce(
      (count, row) => count + row.payments.filter((p) => p.transactionId !== null).length,
      0,
    );
    if (received > 0) {
      throw new AppError(
        'CONFLICT',
        'This debt has payments that moved money. Remove the payments first',
        { reason: 'HAS_PAYMENTS', count: received },
      );
    }
    const transactionIds = rows
      .flatMap((row) => [row.transactionId, ...row.payments.map((p) => p.transactionId)])
      .filter((id): id is string => id !== null);
    await client.transaction.deleteMany({ where: { userId, id: { in: transactionIds } } });
    await keepSplitState(client, rows);
    await client.debt.deleteMany({ where: { userId, id: { in: rows.map((row) => row.id) } } });
  }

  async function detailRow(userId: string, id: string) {
    const row = await ownedRow(db, userId, id);
    return { ...present(row, new Date()), payments: row.payments.map(presentPayment) };
  }

  async function summary(userId: string) {
    const now = new Date();
    const [rows, accountList] = await Promise.all([
      db.debt.findMany({ where: { userId }, include }),
      accounts.list(userId),
    ]);
    const currency = accountList.summary.currency;
    const mainRows = rows.filter((row) => row.currency === currency);
    const counted = outstandingByCurrency(mainRows.filter((row) => row.includeInNetWorth));
    const main = counted.get(currency) ?? { lent: 0n, borrowed: 0n };
    const positive = accountList.accounts
      .filter((a) => a.currency === currency && !a.excludeFromTotal && a.balance > 0)
      .reduce((sum, a) => sum + BigInt(a.balance), 0n);
    return {
      currency,
      lent: toNumber(main.lent),
      borrowed: toNumber(main.borrowed),
      net: toNumber(main.lent - main.borrowed),
      overdueCount: mainRows.filter((row) => statusOf(row, now) === 'OVERDUE').length,
      overdueBorrowedCount: mainRows.filter(
        (row) => row.direction === 'BORROWED' && statusOf(row, now) === 'OVERDUE',
      ).length,
      highDebt: main.borrowed * 100n > positive * BigInt(HIGH_DEBT_SHARE_PERCENT),
    };
  }

  async function list(userId: string, query: ListQuery) {
    const now = new Date();
    const rows = await db.debt.findMany({
      where: {
        userId,
        ...(query.direction ? { direction: query.direction } : {}),
        ...(query.personId ? { personId: query.personId } : {}),
        ...(query.group ? { groupName: query.group } : {}),
      },
      include,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });
    const items = rows
      .filter((row) => !query.status || statusOf(row, now) === query.status)
      .map((row) => present(row, now));
    return { items, summary: await summary(userId) };
  }

  async function groups(userId: string) {
    const rows = await db.debt.findMany({
      where: { userId, groupName: { not: null } },
      include,
    });
    const currency = await mainCurrency(db, userId);
    const byName = new Map<string, Row[]>();
    for (const row of rows) {
      if (row.groupName) byName.set(row.groupName, [...(byName.get(row.groupName) ?? []), row]);
    }
    return {
      groups: [...byName]
        .map(([name, debts]) => {
          const main = outstandingByCurrency(debts).get(currency);
          return {
            name,
            lent: toNumber(main?.lent),
            borrowed: toNumber(main?.borrowed),
            count: debts.length,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  async function create(userId: string, input: CreateInput) {
    const row = await db.$transaction((tx) => recordIn(tx, userId, input));
    return { ...present(row, new Date()), payments: row.payments.map(presentPayment) };
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const current = await ownedRow(db, userId, id);
    const dueAt = parseDue(input.dueAt);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Debt', id);
      const fresh = await ownedRow(tx, userId, id);
      if (input.amount !== undefined && BigInt(input.amount) < paidOf(fresh)) {
        invalid('amount', 'BELOW_PAID', 'Lower than what was already paid', {
          paid: toNumber(paidOf(fresh)),
        });
      }
      await tx.debt.update({
        where: { id },
        data: {
          ...(input.title === undefined ? {} : { title: input.title }),
          ...(input.note === undefined ? {} : { note: input.note || null }),
          ...(dueAt === undefined ? {} : { dueAt }),
          ...(input.groupName === undefined ? {} : { groupName: input.groupName || null }),
          ...(input.includeInNetWorth === undefined
            ? {}
            : { includeInNetWorth: input.includeInNetWorth }),
          ...(input.amount === undefined ? {} : { amount: BigInt(input.amount) }),
        },
      });
      if (current.transactionId) {
        await tx.transaction.update({
          where: { id: current.transactionId },
          data: {
            ...(input.title === undefined ? {} : { title: input.title }),
            ...(input.amount === undefined ? {} : { amount: BigInt(input.amount) }),
          },
        });
      }
    });
    return detailRow(userId, id);
  }

  async function remove(userId: string, id: string) {
    await ownedRow(db, userId, id);
    await db.$transaction((tx) => removeIn(tx, userId, [id]));
  }

  async function pay(userId: string, id: string, input: PayInput) {
    await db.$transaction((tx) => payIn(tx, userId, id, input));
    return detailRow(userId, id);
  }

  async function updatePayment(
    userId: string,
    id: string,
    paymentId: string,
    input: PaymentChanges,
  ) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Debt', id);
      const debt = await ownedRow(tx, userId, id);
      const payment = debt.payments.find((entry) => entry.id === paymentId);
      if (!payment) throw new AppError('NOT_FOUND', 'Payment not found');
      const amount = input.amount === undefined ? payment.amount : BigInt(input.amount);
      if (amount > payment.amount) {
        assertWithinRemaining(amount, debt.amount - (paidOf(debt) - payment.amount));
      }
      if (input.accountId && input.accountId !== payment.accountId) {
        await usableAccount(tx, userId, input.accountId, debt.currency);
      }
      const occurredAt = input.occurredAt ? new Date(input.occurredAt) : payment.occurredAt;
      if (input.occurredAt) assertNotFuture('occurredAt', occurredAt);
      const accountId = input.accountId === undefined ? payment.accountId : input.accountId;
      const note = input.note === undefined ? payment.note : input.note || null;
      const transactionId = await syncMovement(tx, userId, debt, payment.transactionId, {
        accountId,
        amount,
        occurredAt,
        note,
        noteChanged: input.note !== undefined,
      });
      await tx.debtPayment.update({
        where: { id: paymentId },
        data: { amount, occurredAt, accountId, note, transactionId },
      });
    });
    return detailRow(userId, id);
  }

  async function removePayment(userId: string, id: string, paymentId: string) {
    await ownedRow(db, userId, id);
    const payment = await db.debtPayment.findFirst({ where: { id: paymentId, debtId: id } });
    if (!payment) throw new AppError('NOT_FOUND', 'Payment not found');
    await db.$transaction(async (tx) => {
      if (payment.transactionId)
        await tx.transaction.delete({ where: { id: payment.transactionId } });
      await tx.debtPayment.delete({ where: { id: paymentId } });
    });
    return detailRow(userId, id);
  }

  /** One payment for the rest of each debt, oldest first. Nothing is paid if any step fails. */
  async function settle(userId: string, debts: Row[], accountId: string | null | undefined) {
    const open = debts
      .filter((debt) => remainingOf(debt) > 0n)
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    if (accountId) {
      for (const debt of open) await usableAccount(db, userId, accountId, debt.currency);
    }
    await db.$transaction(async (tx) => {
      for (const debt of open) await payIn(tx, userId, debt.id, { accountId });
    });
    const totals = new Map<string, bigint>();
    for (const debt of open) {
      totals.set(debt.currency, (totals.get(debt.currency) ?? 0n) + remainingOf(debt));
    }
    return {
      count: open.length,
      totals: [...totals].map(([currency, total]) => ({ currency, total: toNumber(total) })),
    };
  }

  async function settlePerson(
    userId: string,
    personId: string,
    direction: DebtDirection,
    accountId: string | null | undefined,
  ) {
    await people.owned(userId, personId);
    const debts = await db.debt.findMany({ where: { userId, personId, direction }, include });
    return settle(userId, debts, accountId);
  }

  async function settleSelected(
    userId: string,
    ids: string[],
    accountId: string | null | undefined,
  ) {
    const unique = [...new Set(ids)];
    const debts = await db.debt.findMany({ where: { userId, id: { in: unique } }, include });
    if (debts.length !== unique.length) throw new AppError('NOT_FOUND', 'Debt not found');
    if (new Set(debts.map((debt) => debt.direction)).size > 1) {
      invalid('ids', 'MIXED_DIRECTION', 'Settle money you lent and money you borrowed separately');
    }
    return settle(userId, debts, accountId);
  }

  return {
    list,
    summary,
    groups,
    create,
    update,
    remove,
    pay,
    updatePayment,
    removePayment,
    settlePerson,
    settleSelected,
    get: detailRow,
    recordIn,
    payIn,
    removeIn,
  };
}

export type DebtService = ReturnType<typeof createDebtService>;
