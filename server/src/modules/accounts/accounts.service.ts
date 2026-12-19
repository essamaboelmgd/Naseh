import type { Account, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import { withQuotaLock } from '../../lib/quota-lock.js';
import { lockRow } from '../../lib/row-lock.js';
import { addLocalDays, dateKey, periodContaining } from '../../lib/period.js';
import type { Database } from '../../lib/prisma.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { z } from 'zod';
import type { createAccountBody, updateAccountBody } from './accounts.schemas.js';
import { effectOn, movements } from './balances.js';
import { DEFAULT_MIN_PAYMENT_PERCENT, summarizeCard } from './card.js';
import type { InstitutionCode } from './institutions.js';

const HISTORY_DAYS = 30;
const KIND_ORDER = ['BANK', 'WALLET', 'CASH', 'SAVINGS', 'CREDIT_CARD'] as const;

type CreateInput = z.output<typeof createAccountBody>;
type UpdateInput = z.output<typeof updateAccountBody>;

const CARD_FIELDS = ['statementDay', 'dueDay', 'minPaymentPercent'] as const;

/** Statement and payment settings only mean something on a credit card. */
function assertCardFieldsAllowed(
  kind: string,
  input: Partial<Record<(typeof CARD_FIELDS)[number], number | null>>,
) {
  if (kind === 'CREDIT_CARD') return;
  const field = CARD_FIELDS.find((name) => input[name] !== undefined && input[name] !== null);
  if (field) {
    throw new AppError('VALIDATION_FAILED', 'Only credit cards have statement and due days', {
      field,
      reason: 'NOT_ALLOWED',
    });
  }
}

export function presentAccount(account: Account, balance: bigint) {
  return {
    id: account.id,
    name: account.name,
    kind: account.kind,
    institution: account.institution as InstitutionCode | null,
    last4: account.last4,
    currency: account.currency,
    balance: toNumber(balance),
    openingBalance: toNumber(account.openingBalance),
    creditLimit: account.creditLimit === null ? null : toNumber(account.creditLimit),
    statementDay: account.statementDay,
    dueDay: account.dueDay,
    minPaymentPercent: account.minPaymentPercent,
    excludeFromTotal: account.excludeFromTotal,
    archived: account.archivedAt !== null,
    createdAt: account.createdAt.toISOString(),
  };
}

export function createAccountService(db: Database, subscriptions: SubscriptionService) {
  async function owned(userId: string, id: string, client: Prisma.TransactionClient = db) {
    const account = await client.account.findFirst({ where: { id, userId } });
    if (!account) throw new AppError('NOT_FOUND', 'Account not found');
    return account;
  }

  async function balanceOf(account: Account, client: Pick<Database, '$queryRaw'> = db) {
    const moved = await movements(client, account.userId);
    return account.openingBalance + (moved.get(account.id) ?? 0n);
  }

  async function list(
    userId: string,
    includeArchived = false,
    client: Prisma.TransactionClient = db,
  ) {
    const user = await client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true, salaryDay: true },
    });
    const period = periodContaining(new Date(), user.salaryDay ?? 1);
    const accounts = await client.account.findMany({
      where: { userId, ...(includeArchived ? {} : { archivedAt: null }) },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    const moved = await movements(client, userId);
    const movedThisPeriod = await movements(client, userId, period.start);

    const presented = accounts.map((account) =>
      presentAccount(account, account.openingBalance + (moved.get(account.id) ?? 0n)),
    );
    const counted = accounts.filter((a) => !a.excludeFromTotal && a.archivedAt === null);
    const main = counted.filter((a) => a.currency === user.currency);
    const balance = (a: Account) => a.openingBalance + (moved.get(a.id) ?? 0n);

    const byKind = KIND_ORDER.map((kind) => ({
      kind,
      total: toNumber(main.filter((a) => a.kind === kind).reduce((s, a) => s + balance(a), 0n)),
    })).filter((entry) => main.some((a) => a.kind === entry.kind));

    const others = new Map<string, bigint>();
    for (const account of counted.filter((a) => a.currency !== user.currency)) {
      others.set(account.currency, (others.get(account.currency) ?? 0n) + balance(account));
    }

    return {
      accounts: presented,
      summary: {
        currency: user.currency,
        total: toNumber(main.reduce((sum, a) => sum + balance(a), 0n)),
        changeThisPeriod: toNumber(
          main.reduce((sum, a) => sum + (movedThisPeriod.get(a.id) ?? 0n), 0n),
        ),
        byKind,
        otherCurrencies: [...others].map(([currency, total]) => ({
          currency,
          total: toNumber(total),
        })),
      },
    };
  }

  async function detail(userId: string, id: string) {
    const account = await owned(userId, id);
    const balance = await balanceOf(account);
    const today = addLocalDays(new Date(), 0);
    const firstDay = addLocalDays(today, -(HISTORY_DAYS - 1));
    const recent = await db.transaction.findMany({
      where: {
        userId,
        occurredAt: { gte: firstDay },
        OR: [{ accountId: id }, { toAccountId: id }],
      },
      select: {
        type: true,
        accountId: true,
        toAccountId: true,
        amount: true,
        toAmount: true,
        fee: true,
        occurredAt: true,
      },
    });

    const trades = await db.holdingTrade.findMany({
      where: { accountId: id, holding: { userId }, occurredAt: { gte: firstDay } },
    });
    const history = Array.from({ length: HISTORY_DAYS }, (_, index) => {
      const dayEnd = addLocalDays(firstDay, index + 1);
      const later = recent
        .filter((tx) => tx.occurredAt >= dayEnd)
        .reduce((sum, tx) => sum + effectOn(tx, id), 0n);
      const laterTrades = trades
        .filter((trade) => trade.occurredAt >= dayEnd)
        .reduce((sum, trade) => sum + (trade.type === 'BUY' ? -trade.amount : trade.amount), 0n);
      return {
        date: dateKey(addLocalDays(firstDay, index)),
        balance: toNumber(balance - later - laterTrades),
      };
    });

    return { account: presentAccount(account, balance), history };
  }

  async function create(userId: string, input: CreateInput) {
    const account = await withQuotaLock(db, userId, async (tx) => {
      const [user, active] = await Promise.all([
        tx.user.findUniqueOrThrow({ where: { id: userId }, select: { currency: true } }),
        tx.account.count({ where: { userId, archivedAt: null } }),
      ]);
      await subscriptions.assertWithinQuota(userId, 'accounts', active, tx);
      assertCardFieldsAllowed(input.kind, input);
      const isCard = input.kind === 'CREDIT_CARD';
      return tx.account.create({
        data: {
          userId,
          name: input.name,
          kind: input.kind,
          institution: input.institution ?? null,
          last4: input.last4 ?? null,
          currency: input.currency ?? user.currency,
          openingBalance: BigInt(input.openingBalance),
          creditLimit: input.creditLimit == null ? null : BigInt(input.creditLimit),
          excludeFromTotal: input.excludeFromTotal,
          statementDay: input.statementDay ?? null,
          dueDay: input.dueDay ?? null,
          minPaymentPercent: isCard
            ? (input.minPaymentPercent ?? DEFAULT_MIN_PAYMENT_PERCENT)
            : null,
          sortOrder: active,
        },
      });
    });
    return presentAccount(account, account.openingBalance);
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const account = await withQuotaLock(db, userId, async (tx) => {
      const current = await owned(userId, id, tx);
      const { archived, openingBalance, creditLimit, ...rest } = input;
      const kind = input.kind ?? current.kind;
      assertCardFieldsAllowed(kind, rest);
      if (archived === false && current.archivedAt) {
        const active = await tx.account.count({ where: { userId, archivedAt: null } });
        await subscriptions.assertWithinQuota(userId, 'accounts', active, tx);
      }
      const cardDefaults =
        kind !== 'CREDIT_CARD'
          ? { statementDay: null, dueDay: null, minPaymentPercent: null }
          : current.kind !== 'CREDIT_CARD'
            ? { minPaymentPercent: DEFAULT_MIN_PAYMENT_PERCENT }
            : {};
      return tx.account.update({
        where: { id },
        data: {
          ...cardDefaults,
          ...rest,
          ...(openingBalance === undefined ? {} : { openingBalance: BigInt(openingBalance) }),
          ...(creditLimit === undefined
            ? {}
            : { creditLimit: creditLimit === null ? null : BigInt(creditLimit) }),
          ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
        },
      });
    });
    return presentAccount(account, await balanceOf(account));
  }

  async function card(userId: string, id: string) {
    const account = await owned(userId, id);
    if (account.kind !== 'CREDIT_CARD') {
      throw new AppError('CONFLICT', 'This account is not a credit card');
    }
    return summarizeCard(account, await balanceOf(account));
  }

  async function remove(userId: string, id: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Account', id);
      if (!(await tx.account.findFirst({ where: { id, userId } })))
        throw new AppError('NOT_FOUND', 'Account not found');
      if (await tx.holdingTrade.count({ where: { accountId: id } })) {
        throw new AppError('CONFLICT', 'This account has holding trades. Archive it instead');
      }
      const transfers = await tx.transaction.count({
        where: { type: 'TRANSFER', OR: [{ accountId: id }, { toAccountId: id }] },
      });
      if (transfers > 0) {
        throw new AppError(
          'CONFLICT',
          'This account has transfers. Archive it instead; deleting would change the other account',
          { reason: 'HAS_TRANSFERS', count: transfers },
        );
      }
      await tx.account.delete({ where: { id } });
    });
  }

  async function adjust(userId: string, id: string, target: number) {
    const account = await owned(userId, id);
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Account', id);
      const difference = BigInt(target) - (await balanceOf(account, tx));
      if (difference === 0n) return;
      await tx.transaction.create({
        data: {
          userId,
          type: 'ADJUSTMENT',
          accountId: id,
          amount: difference,
          title: 'تعديل الرصيد',
          occurredAt: new Date(),
          excludeFromStats: true,
        },
      });
    });
    return presentAccount(account, BigInt(target));
  }

  return { owned, balanceOf, list, detail, card, create, update, remove, adjust };
}

export type AccountService = ReturnType<typeof createAccountService>;
