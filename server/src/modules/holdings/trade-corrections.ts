import type { z } from 'zod';
import type { Holding, HoldingTrade, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { divRound } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { lockRow } from '../../lib/row-lock.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { updateTradeBody } from './holdings.schemas.js';
import { QUANTITY_SCALE, formatQuantity } from './quantity.js';
import { editableHistory, replayTrades, type Position } from './trade-history.js';

type Client = Prisma.TransactionClient;
type TradeChanges = z.output<typeof updateTradeBody>;

interface Dependencies {
  db: Database;
  subscriptions: SubscriptionService;
  owned: (userId: string, id: string, client: Client) => Promise<Holding>;
  linkedAccount: (
    tx: Client,
    userId: string,
    accountId: string | undefined,
    amount: bigint,
    allowArchived?: boolean,
  ) => Promise<void>;
  quantityFor: (text: string, row: Holding) => bigint;
  assertSupportedCost: (amount: bigint) => void;
}

/** The whole trade history in the order it was recorded, which is the order costs follow. */
export const recordedTrades = (client: Client, holdingId: string) =>
  client.holdingTrade.findMany({
    where: { holdingId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

/** Changes or removes a recorded trade, leaving the holding as if it had always been that way. */
export function createTradeCorrections(deps: Dependencies) {
  const { db, subscriptions, owned, linkedAccount, quantityFor, assertSupportedCost } = deps;

  async function load(tx: Client, userId: string, id: string, tradeId: string) {
    await lockRow(tx, 'User', userId);
    await lockRow(tx, 'Holding', id);
    const holding = await owned(userId, id, tx);
    const all = await recordedTrades(tx, id);
    const trade = all.find((entry) => entry.id === tradeId);
    if (!trade) throw new AppError('NOT_FOUND', 'Trade not found');
    const history = editableHistory(holding, all);
    if (!history.trades.some((entry) => entry.id === tradeId)) {
      throw new AppError(
        'CONFLICT',
        'The quantity or cost was corrected by hand, so this trade can no longer change',
        { reason: 'HISTORY_CORRECTED' },
      );
    }
    return { holding, trade, history, isFirst: all[0]?.id === tradeId };
  }

  type Loaded = Awaited<ReturnType<typeof load>>;

  /** The limits buying more applies to what is held. */
  function assertPosition(holding: Holding, { quantity, cost }: Position) {
    if (quantity > 0n) quantityFor(formatQuantity(quantity), holding);
    assertSupportedCost(cost);
  }

  /** Stores the position and sale profits that follow from the changed list of trades. */
  async function settle(
    tx: Client,
    userId: string,
    { holding, history }: Loaded,
    trades: Loaded['history']['trades'],
    boughtAt?: Date,
  ) {
    const replay = replayTrades(history.start, trades);
    if (!replay) {
      throw new AppError('CONFLICT', 'A sale would then be larger than what was held', {
        reason: 'EXCEEDS_HELD',
      });
    }
    for (const position of replay.positions) assertPosition(holding, position);
    const { quantity, cost } = replay.end;
    if (holding.closedAt && quantity > 0n) {
      const open = await tx.holding.count({ where: { userId, closedAt: null } });
      await subscriptions.assertWithinQuota(userId, 'holdings', open, tx);
    }
    for (const trade of trades) {
      const realizedProfit = replay.realized.get(trade.id);
      if (realizedProfit === undefined || realizedProfit === trade.realizedProfit) continue;
      await tx.holdingTrade.update({ where: { id: trade.id }, data: { realizedProfit } });
    }
    await tx.holding.update({
      where: { id: holding.id },
      data: {
        quantity,
        costBasis: cost,
        closedAt: quantity === 0n ? (holding.closedAt ?? new Date()) : null,
        ...(boughtAt ? { createdAt: boughtAt } : {}),
        // Without an exact history this time proves that nothing was corrected after the trade.
        ...(history.exact ? {} : { updatedAt: holding.updatedAt }),
      },
    });
  }

  function amountOf(trade: HoldingTrade, quantity: bigint, input: TradeChanges) {
    if (input.totalAmount !== undefined) return BigInt(input.totalAmount);
    if (input.unitPrice !== undefined) {
      return divRound(quantity * BigInt(input.unitPrice), QUANTITY_SCALE);
    }
    return trade.amount;
  }

  /** The first purchase carries the date the holding was bought on; distributions follow it. */
  async function movedPurchaseDate(tx: Client, loaded: Loaded, occurredAt: Date) {
    const { holding, trade, isFirst } = loaded;
    if (!isFirst || trade.occurredAt.getTime() !== holding.createdAt.getTime()) return undefined;
    const earlier = await tx.holdingYield.count({
      where: { holdingId: holding.id, occurredAt: { lt: occurredAt } },
    });
    if (earlier > 0) {
      throw new AppError('VALIDATION_FAILED', 'A distribution was recorded before this date', {
        field: 'occurredAt',
        reason: 'AFTER_DISTRIBUTION',
      });
    }
    return occurredAt;
  }

  async function update(userId: string, id: string, tradeId: string, input: TradeChanges) {
    await db.$transaction(async (tx) => {
      const loaded = await load(tx, userId, id, tradeId);
      const { trade, holding, history } = loaded;
      const quantity =
        input.quantity === undefined ? trade.quantity : quantityFor(input.quantity, holding);
      const amount = amountOf(trade, quantity, input);
      assertSupportedCost(amount);
      const accountId = input.accountId === undefined ? trade.accountId : input.accountId;
      const occurredAt = input.occurredAt ? new Date(input.occurredAt) : trade.occurredAt;
      const accountStays = accountId === trade.accountId;
      if (accountId && (!accountStays || amount !== trade.amount)) {
        await linkedAccount(tx, userId, accountId, amount, accountStays);
      }
      const boughtAt = input.occurredAt
        ? await movedPurchaseDate(tx, loaded, occurredAt)
        : undefined;
      const changes = { quantity, amount, accountId, occurredAt };
      await tx.holdingTrade.update({ where: { id: tradeId }, data: changes });
      await settle(
        tx,
        userId,
        loaded,
        history.trades.map((entry) => (entry.id === tradeId ? { ...entry, ...changes } : entry)),
        boughtAt,
      );
    });
  }

  async function remove(userId: string, id: string, tradeId: string) {
    await db.$transaction(async (tx) => {
      const loaded = await load(tx, userId, id, tradeId);
      await tx.holdingTrade.delete({ where: { id: tradeId } });
      await settle(
        tx,
        userId,
        loaded,
        loaded.history.trades.filter((entry) => entry.id !== tradeId),
      );
    });
  }

  return { update, remove };
}
