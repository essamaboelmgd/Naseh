import { accountRefSelect, presentAccountRef } from '../accounts/account-ref.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { MAX_AMOUNT, toNumber } from '../../lib/money.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import { addLocalDays, dateKey, parseDateKey } from '../../lib/period.js';
import { DAY, addMs } from '../../lib/time.js';
import type { z } from 'zod';
import type { AccountService } from '../accounts/accounts.service.js';
import type { CategoryService } from '../categories/categories.service.js';
import { presentCategoryRef } from '../categories/categories.service.js';
import { OTHER_CATEGORY } from '../categories/defaults.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import { suggestedTransferFee } from './fees.js';
import type {
  createTransactionBody,
  listTransactionsQuery,
  refundBody,
  updateTransactionBody,
} from './transactions.schemas.js';

/** Free plans see this many days back; balances always count everything. */
export const FREE_HISTORY_DAYS = 90;

type CreateInput = z.output<typeof createTransactionBody>;
type UpdateInput = z.output<typeof updateTransactionBody>;
type ListQuery = z.output<typeof listTransactionsQuery>;

const debtRef = {
  select: { id: true, direction: true, person: { select: { name: true } } },
} as const;

const DEBT_TYPES = ['DEBT_OUT', 'DEBT_IN'] as const;
const isDebtMove = (type: string) => type === 'DEBT_OUT' || type === 'DEBT_IN';

const include = {
  account: accountRefSelect,
  toAccount: accountRefSelect,
  category: true,
  refunds: { select: { amount: true } },
  debt: debtRef,
  debtPayment: { select: { debt: debtRef } },
  occurrences: { select: { id: true }, take: 1 },
} satisfies Prisma.TransactionInclude;

type Row = Prisma.TransactionGetPayload<{ include: typeof include }>;

interface Draft {
  type: 'EXPENSE' | 'INCOME' | 'TRANSFER';
  accountId: string;
  toAccountId: string | null;
  amount: number;
  toAmount: number | null;
  fee: number;
  categoryId: string | null;
  title: string | null;
  note: string | null;
  occurredAt: Date;
}

const refunded = (row: Row) => row.refunds.reduce((sum, refund) => sum + refund.amount, 0n);

function presentDebtRef(row: Row) {
  const debt = row.debt ?? row.debtPayment?.debt;
  return debt ? { id: debt.id, personName: debt.person.name, direction: debt.direction } : null;
}

type ManagedBy = 'DEBT' | 'RECURRING' | 'SPLIT';

/**
 * What owns this transaction and must be undone instead of deleting it. A split comes before a
 * bill payment: it also fixes the amount and account, and undoing the bill would delete its expense.
 */
function managerOf(row: Row, inSplit: boolean): ManagedBy | null {
  if (isDebtMove(row.type) || row.debtPayment) return 'DEBT';
  if (inSplit) return 'SPLIT';
  return row.occurrences.length > 0 ? 'RECURRING' : null;
}

function present(row: Row, inSplit: boolean) {
  return {
    id: row.id,
    type: row.type,
    amount: toNumber(row.amount),
    fee: toNumber(row.fee),
    toAmount: row.toAmount === null ? null : toNumber(row.toAmount),
    currency: row.account.currency,
    account: presentAccountRef(row.account),
    toAccount: row.toAccount ? presentAccountRef(row.toAccount) : null,
    category: row.category ? presentCategoryRef(row.category) : null,
    debt: presentDebtRef(row),
    managedBy: managerOf(row, inSplit),
    title: row.title,
    note: row.note,
    occurredAt: row.occurredAt.toISOString(),
    source: row.source,
    excludeFromStats: row.excludeFromStats,
    refundOfId: row.refundOfId,
    refundedAmount: toNumber(refunded(row)),
    createdAt: row.createdAt.toISOString(),
  };
}

function invalid(field: string, reason: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason });
}

function aboveRefundable(max: bigint): never {
  throw new AppError('VALIDATION_FAILED', 'More than what is left to refund', {
    field: 'amount',
    reason: 'ABOVE_REMAINING',
    max: toNumber(max),
  });
}

function validateDate(date: Date) {
  if (date.getTime() > Date.now() + DAY) {
    invalid('occurredAt', 'FUTURE_DATE', 'Transactions cannot be dated in the future');
  }
}

const ARABIC_DIGITS = /[٠-٩]/g;
function searchedAmount(q: string): bigint | null {
  const normalized = q
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[,٬]/g, '');
  const value = Number(normalized);
  const piastres = Math.round(value * 100);
  return Number.isFinite(value) && value > 0 && piastres <= MAX_AMOUNT ? BigInt(piastres) : null;
}

interface Dependencies {
  db: Database;
  subscriptions: SubscriptionService;
  accounts: AccountService;
  categories: CategoryService;
}

export function createTransactionService({
  db,
  subscriptions,
  accounts,
  categories,
}: Dependencies) {
  async function owned(
    userId: string,
    id: string,
    client: Prisma.TransactionClient | Database = db,
  ) {
    const row = await client.transaction.findFirst({ where: { id, userId }, include });
    if (!row) throw new AppError('NOT_FOUND', 'Transaction not found');
    return row;
  }

  /** Only expenses can belong to a split, so other pages cost no extra query. */
  async function presentRows(rows: Row[], client: Prisma.TransactionClient = db) {
    const expenses = rows.filter((row) => row.type === 'EXPENSE');
    const splits = expenses.length
      ? await client.splitBill.findMany({
          where: {
            userId: { in: [...new Set(expenses.map((row) => row.userId))] },
            transactionId: { in: expenses.map((row) => row.id) },
          },
          select: { transactionId: true },
        })
      : [];
    const inSplit = new Set(splits.map((split) => split.transactionId));
    return rows.map((row) => present(row, inSplit.has(row.id)));
  }

  async function presentRow(row: Row, client: Prisma.TransactionClient = db) {
    const [presented] = await presentRows([row], client);
    return presented as ReturnType<typeof present>;
  }

  async function filters(userId: string, query: ListQuery) {
    const conditions: Prisma.TransactionWhereInput[] = [{ userId }];
    if (query.from) conditions.push({ occurredAt: { gte: new Date(query.from) } });
    if (query.to) conditions.push({ occurredAt: { lt: new Date(query.to) } });
    if (query.type) conditions.push({ type: query.type });
    if (query.accountId) {
      conditions.push({ OR: [{ accountId: query.accountId }, { toAccountId: query.accountId }] });
    }
    if (query.categoryId) {
      await categories.owned(userId, query.categoryId);
      const children = await db.category.findMany({
        where: { userId, parentId: query.categoryId },
        select: { id: true },
      });
      conditions.push({ categoryId: { in: [query.categoryId, ...children.map((c) => c.id)] } });
    }
    if (query.minAmount !== undefined)
      conditions.push({ amount: { gte: BigInt(query.minAmount) } });
    if (query.maxAmount !== undefined)
      conditions.push({ amount: { lte: BigInt(query.maxAmount) } });
    if (query.q) {
      const text = { contains: query.q, mode: 'insensitive' as const };
      const amount = searchedAmount(query.q);
      conditions.push({
        OR: [
          { title: text },
          { note: text },
          { category: { name: text } },
          { account: { name: text } },
          ...(amount === null ? [] : [{ amount }]),
        ],
      });
    }
    return conditions;
  }

  /** A transfer fee belongs to the account it was paid from, never to the one that received the money. */
  async function totalsFor(
    where: Prisma.TransactionWhereInput,
    currency: string,
    feeAccountId?: string,
  ) {
    const counted = { excludeFromStats: false, account: { currency } };
    const [rows, transfers] = await Promise.all([
      db.transaction.groupBy({
        by: ['type'],
        where: { AND: [where, { ...counted, type: { not: 'TRANSFER' } }] },
        _sum: { amount: true },
      }),
      db.transaction.aggregate({
        where: {
          AND: [
            where,
            {
              ...counted,
              type: 'TRANSFER',
              ...(feeAccountId ? { accountId: feeAccountId } : {}),
            },
          ],
        },
        _sum: { fee: true },
      }),
    ]);
    const sum = (type: string) => rows.find((row) => row.type === type)?._sum.amount ?? 0n;
    const income = sum('INCOME');
    const spending = sum('EXPENSE') + (transfers._sum.fee ?? 0n) - sum('REFUND');
    return {
      currency,
      income: toNumber(income),
      spending: toNumber(spending),
      net: toNumber(income - spending),
    };
  }

  /** Whole-day totals, in Cairo days, for the days that appear on the page. */
  async function dayTotalsFor(
    where: Prisma.TransactionWhereInput,
    currency: string,
    pageRows: Row[],
    feeAccountId?: string,
  ) {
    const keys = [...new Set(pageRows.map((row) => dateKey(row.occurredAt)))];
    if (keys.length === 0) return [];
    const starts = keys.map((key) => parseDateKey(key));
    const first = new Date(Math.min(...starts.map((d) => d.getTime())));
    const last = new Date(Math.max(...starts.map((d) => d.getTime())));
    const rows = await db.transaction.findMany({
      where: {
        AND: [
          where,
          {
            excludeFromStats: false,
            account: { currency },
            occurredAt: { gte: first, lt: addLocalDays(last, 1) },
            type: { in: ['INCOME', 'EXPENSE', 'TRANSFER', 'REFUND'] },
          },
        ],
      },
      select: { type: true, amount: true, fee: true, occurredAt: true, accountId: true },
    });
    const sums = new Map(keys.map((key) => [key, { income: 0n, spending: 0n }]));
    for (const row of rows) {
      const day = sums.get(dateKey(row.occurredAt));
      if (!day) continue;
      if (row.type === 'INCOME') day.income += row.amount;
      else if (row.type === 'EXPENSE') day.spending += row.amount;
      else if (row.type === 'TRANSFER') {
        if (!feeAccountId || row.accountId === feeAccountId) day.spending += row.fee;
      } else day.spending -= row.amount;
    }
    return keys.map((date) => {
      const { income, spending } = sums.get(date) as { income: bigint; spending: bigint };
      return {
        date,
        income: toNumber(income),
        spending: toNumber(spending),
        net: toNumber(income - spending),
      };
    });
  }

  async function list(userId: string, query: ListQuery) {
    const [user, plan, conditions] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: userId }, select: { currency: true } }),
      subscriptions.current(userId),
      filters(userId, query),
    ]);
    const limitedFrom = plan.limits.fullHistory
      ? null
      : addMs(new Date(), -FREE_HISTORY_DAYS * DAY);
    const visible: Prisma.TransactionWhereInput = {
      AND: [...conditions, ...(limitedFrom ? [{ occurredAt: { gte: limitedFrom } }] : [])],
    };

    const [rows, total, hiddenCount, totals] = await Promise.all([
      db.transaction.findMany({
        where: visible,
        include,
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.transaction.count({ where: visible }),
      limitedFrom
        ? db.transaction.count({
            where: { AND: [...conditions, { occurredAt: { lt: limitedFrom } }] },
          })
        : Promise.resolve(0),
      totalsFor(visible, user.currency, query.accountId),
    ]);
    const days = await dayTotalsFor(visible, user.currency, rows, query.accountId);

    return {
      items: await presentRows(rows),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totals,
      days,
      history: { limitedFrom: limitedFrom?.toISOString() ?? null, hiddenCount },
    };
  }

  /** One transaction; the free plan cannot reach back past its history window. */
  async function get(userId: string, id: string) {
    const [row, plan] = await Promise.all([owned(userId, id), subscriptions.current(userId)]);
    if (!plan.limits.fullHistory && row.occurredAt < addMs(new Date(), -FREE_HISTORY_DAYS * DAY)) {
      throw new AppError('NOT_FOUND', 'Transaction not found');
    }
    return presentRow(row);
  }

  async function recent(userId: string, take: number) {
    const rows = await db.transaction.findMany({
      where: { userId },
      include,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take,
    });
    return presentRows(rows);
  }

  async function matching(where: Prisma.TransactionWhereInput, take: number) {
    const rows = await db.transaction.findMany({
      where,
      include,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take,
    });
    return presentRows(rows);
  }

  /** `before` is the recorded entry: what it already points at may have been archived since. */
  async function validate(
    userId: string,
    draft: Draft,
    client: Prisma.TransactionClient = db,
    before?: Row,
  ) {
    const sameMoney =
      before !== undefined &&
      before.accountId === draft.accountId &&
      before.toAccountId === draft.toAccountId &&
      before.amount === BigInt(draft.amount) &&
      before.toAmount === (draft.toAmount === null ? null : BigInt(draft.toAmount)) &&
      before.fee === BigInt(draft.fee);
    const ids = [draft.accountId, draft.toAccountId].filter((id): id is string => id !== null);
    const found = await client.account.findMany({ where: { userId, id: { in: ids } } });
    const account = found.find((a) => a.id === draft.accountId);
    if (!account) throw new AppError('NOT_FOUND', 'Account not found');
    if (account.archivedAt && !sameMoney)
      invalid('accountId', 'ARCHIVED', 'This account is archived');
    validateDate(draft.occurredAt);

    if (draft.type === 'TRANSFER') {
      if (!draft.toAccountId) invalid('toAccountId', 'REQUIRED', 'Choose where the money goes');
      if (draft.toAccountId === draft.accountId) {
        invalid('toAccountId', 'SAME_ACCOUNT', 'Pick two different accounts');
      }
      const destination = found.find((a) => a.id === draft.toAccountId);
      if (!destination) throw new AppError('NOT_FOUND', 'Account not found');
      if (destination.archivedAt && !sameMoney) {
        invalid('toAccountId', 'ARCHIVED', 'This account is archived');
      }
      if (draft.categoryId) invalid('categoryId', 'NOT_ALLOWED', 'Transfers have no category');
      const sameCurrency = destination.currency === account.currency;
      if (sameCurrency && draft.toAmount !== null) {
        invalid('toAmount', 'NOT_ALLOWED', 'Only for transfers between currencies');
      }
      if (!sameCurrency && draft.toAmount === null) {
        invalid('toAmount', 'REQUIRED', 'How much arrived in the other currency?');
      }
      return;
    }

    if (draft.toAccountId || draft.toAmount !== null || draft.fee > 0) {
      invalid('toAccountId', 'NOT_ALLOWED', 'Only transfers have a destination or a fee');
    }
    if (!draft.categoryId) invalid('categoryId', 'REQUIRED', 'Choose a category');
    const category = await client.category.findFirst({ where: { userId, id: draft.categoryId } });
    if (!category) throw new AppError('NOT_FOUND', 'Category not found');
    if (category.kind !== draft.type) {
      invalid(
        'categoryId',
        'KIND_MISMATCH',
        `This category is not for ${draft.type.toLowerCase()}`,
      );
    }
    if (category.archivedAt && category.id !== before?.categoryId) {
      invalid('categoryId', 'ARCHIVED', 'This category is archived');
    }
    if (category.key === OTHER_CATEGORY[draft.type] && !draft.note && !draft.title) {
      invalid('note', 'NOTE_REQUIRED', 'Write what it was for');
    }
  }

  const toData = (draft: Draft) => ({
    accountId: draft.accountId,
    toAccountId: draft.toAccountId,
    amount: BigInt(draft.amount),
    toAmount: draft.toAmount === null ? null : BigInt(draft.toAmount),
    fee: BigInt(draft.fee),
    categoryId: draft.categoryId,
    title: draft.title || null,
    note: draft.note || null,
    occurredAt: draft.occurredAt,
  });

  async function create(userId: string, input: CreateInput, client: Prisma.TransactionClient = db) {
    const draft: Draft = {
      type: input.type,
      accountId: input.accountId,
      toAccountId: input.toAccountId ?? null,
      amount: input.amount,
      toAmount: input.toAmount ?? null,
      fee: input.fee ?? 0,
      categoryId: input.categoryId ?? null,
      title: input.title ?? null,
      note: input.note ?? null,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
    };
    await validate(userId, draft, client);
    const row = await client.transaction.create({
      data: {
        userId,
        type: draft.type,
        excludeFromStats: input.excludeFromStats ?? false,
        ...toData(draft),
      },
      include,
    });
    return presentRow(row, client);
  }

  /** A corrected refund may take what the other refunds of the expense left. */
  async function assertRefundable(
    client: Prisma.TransactionClient,
    userId: string,
    refund: Row,
    amount: number,
  ) {
    if (!refund.refundOfId) return;
    const original = await owned(userId, refund.refundOfId, client);
    const max = original.amount - refunded(original) + refund.amount;
    if (BigInt(amount) > max) aboveRefundable(max);
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const { refundOfId } = await owned(userId, id);
    return db.$transaction(async (tx) => {
      // The refunded expense first, in the order a new refund takes its locks.
      if (refundOfId) await lockRow(tx, 'Transaction', refundOfId);
      await lockRow(tx, 'Transaction', id);
      const current = await owned(userId, id, tx);
      if (isDebtMove(current.type) || current.debtPayment) {
        invalid('type', 'NOT_ALLOWED', 'Change the debt instead; its money movement follows it');
      }
      if (current.type === 'REFUND' || current.type === 'ADJUSTMENT') {
        if (input.occurredAt) validateDate(new Date(input.occurredAt));
        const touched = Object.keys(input).filter(
          (key) => input[key as keyof UpdateInput] !== undefined,
        );
        const open = ['title', 'note', 'occurredAt', ...(current.refundOfId ? ['amount'] : [])];
        const [first] = touched.filter((key) => !open.includes(key));
        if (first) invalid(first, 'NOT_EDITABLE', 'This field cannot change here');
        if (input.amount !== undefined) await assertRefundable(tx, userId, current, input.amount);
        const row = await tx.transaction.update({
          where: { id },
          data: {
            ...(input.title === undefined ? {} : { title: input.title || null }),
            ...(input.note === undefined ? {} : { note: input.note || null }),
            ...(input.amount === undefined ? {} : { amount: BigInt(input.amount) }),
            ...(input.occurredAt ? { occurredAt: new Date(input.occurredAt) } : {}),
          },
          include,
        });
        return presentRow(row, tx);
      }

      const kept = <T>(value: T | undefined, fallback: T) =>
        value === undefined ? fallback : value;
      const draft: Draft = {
        type: current.type,
        accountId: input.accountId ?? current.accountId,
        toAccountId: kept(input.toAccountId, current.toAccountId),
        amount: input.amount ?? toNumber(current.amount),
        toAmount: kept(
          input.toAmount,
          current.toAmount === null ? null : toNumber(current.toAmount),
        ),
        fee: input.fee ?? toNumber(current.fee),
        categoryId: kept(input.categoryId, current.categoryId),
        title: kept(input.title, current.title),
        note: kept(input.note, current.note),
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : current.occurredAt,
      };
      const { managedBy } = await presentRow(current, tx);
      if (managedBy === 'SPLIT' && (input.amount !== undefined || input.accountId !== undefined)) {
        throw new AppError(
          'CONFLICT',
          'This expense is part of a split bill. Delete the split to change it',
          { reason: 'MANAGED_BY_SPLIT' },
        );
      }
      if (
        input.accountId !== undefined &&
        input.accountId !== current.accountId &&
        current.refunds.length
      ) {
        invalid(
          'accountId',
          'NOT_EDITABLE',
          'An expense with refunds must keep its original account',
        );
      }
      await validate(userId, draft, tx, current);
      if (BigInt(draft.amount) < refunded(current)) {
        invalid('amount', 'BELOW_REFUNDED', 'Lower than what was already refunded');
      }
      const updated = await tx.transaction.update({
        where: { id },
        data: {
          ...toData(draft),
          ...(input.excludeFromStats === undefined
            ? {}
            : { excludeFromStats: input.excludeFromStats }),
        },
        include,
      });
      if (input.excludeFromStats !== undefined && current.type === 'EXPENSE') {
        await tx.transaction.updateMany({
          where: { refundOfId: id },
          data: { excludeFromStats: input.excludeFromStats },
        });
      }
      if (input.categoryId !== undefined && current.type === 'EXPENSE') {
        await tx.transaction.updateMany({
          where: { refundOfId: id },
          data: { categoryId: draft.categoryId },
        });
      }
      if (managedBy === 'RECURRING' && input.amount !== undefined) {
        await tx.recurringOccurrence.updateMany({
          where: { transactionId: id },
          data: { amount: BigInt(input.amount) },
        });
      }
      return presentRow(updated, tx);
    });
  }

  async function remove(userId: string, id: string) {
    const current = await owned(userId, id);
    const { managedBy } = await presentRow(current);
    if (managedBy === 'DEBT') {
      throw new AppError(
        'CONFLICT',
        'This movement belongs to a debt. Delete the debt or payment',
        {
          reason: 'MANAGED_BY_DEBT',
        },
      );
    }
    if (managedBy === 'RECURRING') {
      throw new AppError('CONFLICT', 'This is a bill payment. Undo the payment instead', {
        reason: 'MANAGED_BY_RECURRING',
      });
    }
    if (managedBy === 'SPLIT') {
      throw new AppError('CONFLICT', 'This expense is part of a split bill. Delete the split', {
        reason: 'MANAGED_BY_SPLIT',
      });
    }
    await db.transaction.delete({ where: { id } });
  }

  async function refund(userId: string, id: string, input: z.output<typeof refundBody>) {
    if (input.occurredAt) validateDate(new Date(input.occurredAt));
    await owned(userId, id);
    const row = await db.$transaction(async (tx) => {
      await lockRow(tx, 'Transaction', id);
      const original = await owned(userId, id, tx);
      if (original.type !== 'EXPENSE') {
        throw new AppError('CONFLICT', 'Only expenses can be refunded');
      }
      const remaining = original.amount - refunded(original);
      if (remaining <= 0n) throw new AppError('CONFLICT', 'This expense is already fully refunded');
      const amount = input.amount === undefined ? remaining : BigInt(input.amount);
      if (amount > remaining) {
        aboveRefundable(remaining);
      }
      return tx.transaction.create({
        data: {
          userId,
          type: 'REFUND',
          accountId: original.accountId,
          categoryId: original.categoryId,
          amount,
          title: original.title,
          refundOfId: original.id,
          excludeFromStats: original.excludeFromStats,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
        include,
      });
    });
    return presentRow(row);
  }

  async function bulkDelete(userId: string, ids: string[]) {
    const splits = await db.splitBill.findMany({
      where: { userId, transactionId: { in: ids } },
      select: { transactionId: true },
    });
    const managed = new Set(splits.map((split) => split.transactionId));
    const { count } = await db.transaction.deleteMany({
      where: {
        userId,
        id: { in: ids.filter((id) => !managed.has(id)) },
        type: { notIn: [...DEBT_TYPES] },
        debtPayment: { is: null },
        occurrences: { none: {} },
      },
    });
    return { count };
  }

  async function bulkCategorize(userId: string, ids: string[], categoryId: string) {
    return db.$transaction(async (tx) => {
      const category = await tx.category.findFirst({ where: { id: categoryId, userId } });
      if (!category) throw new AppError('NOT_FOUND', 'Category not found');
      if (category.archivedAt) invalid('categoryId', 'ARCHIVED', 'This category is archived');
      const rows = await tx.transaction.findMany({
        where: { userId, id: { in: ids } },
        select: { id: true, type: true },
      });
      if (rows.some((row) => row.type === 'REFUND'))
        invalid(
          'ids',
          'NOT_EDITABLE',
          'Change the original expense category to update its refunds',
        );
      const matching = rows
        .filter((row) => row.type === category.kind)
        .map((row) => row.id)
        .sort();
      for (const id of matching) await lockRow(tx, 'Transaction', id);
      const { count } = await tx.transaction.updateMany({
        where: { userId, id: { in: matching }, type: category.kind },
        data: { categoryId },
      });
      if (category.kind === 'EXPENSE') {
        await tx.transaction.updateMany({
          where: { userId, refundOfId: { in: matching }, type: 'REFUND' },
          data: { categoryId },
        });
      }
      return { count };
    });
  }

  async function transferFee(userId: string, accountId: string, amount: number) {
    const account = await accounts.owned(userId, accountId);
    const quote = suggestedTransferFee(account.institution, amount);
    const balance = await accounts.balanceOf(account);
    return { ...quote, balanceAfter: toNumber(balance - BigInt(amount) - BigInt(quote.fee)) };
  }

  return {
    list,
    recent,
    matching,
    get,
    getUnrestricted: async (userId: string, id: string, client: Prisma.TransactionClient = db) =>
      presentRow(await owned(userId, id, client), client),
    create,
    update,
    remove,
    refund,
    bulkDelete,
    bulkCategorize,
    transferFee,
  };
}

export type TransactionService = ReturnType<typeof createTransactionService>;
