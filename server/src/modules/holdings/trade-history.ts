import type { Holding, HoldingTrade } from '../../generated/prisma/client.js';
import { divRound } from '../../lib/money.js';

export interface Position {
  quantity: bigint;
  cost: bigint;
}

export type TradeStep = Pick<
  HoldingTrade,
  'id' | 'type' | 'quantity' | 'amount' | 'realizedProfit' | 'accountId' | 'createdAt'
>;

const EMPTY: Position = { quantity: 0n, cost: 0n };

/** Cost of the units a sale takes out: the average cost, or all that is left when it empties. */
export const costOfSale = (held: Position, quantity: bigint): bigint =>
  quantity === held.quantity ? held.cost : divRound(held.cost * quantity, held.quantity);

export interface Replay {
  end: Position;
  /** The position after each trade, in the order they were recorded. */
  positions: Position[];
  realized: Map<string, bigint>;
}

/** Recomputes a position trade by trade; null when a sale would take more than is held. */
export function replayTrades(start: Position, trades: readonly TradeStep[]): Replay | null {
  const positions: Position[] = [];
  const realized = new Map<string, bigint>();
  let held = start;
  for (const trade of trades) {
    if (trade.type === 'BUY') {
      held = { quantity: held.quantity + trade.quantity, cost: held.cost + trade.amount };
    } else {
      if (trade.quantity > held.quantity) return null;
      const cost = costOfSale(held, trade.quantity);
      realized.set(trade.id, trade.amount - cost);
      held = { quantity: held.quantity - trade.quantity, cost: held.cost - cost };
    }
    positions.push(held);
  }
  return { end: held, positions, realized };
}

const undo = (held: Position, trade: TradeStep): Position =>
  trade.type === 'BUY'
    ? { quantity: held.quantity - trade.quantity, cost: held.cost - trade.amount }
    : {
        quantity: held.quantity + trade.quantity,
        cost: held.cost + trade.amount - (trade.realizedProfit ?? 0n),
      };

type StoredHolding = Pick<Holding, 'quantity' | 'costBasis' | 'updatedAt'>;

/**
 * The trades that can change, and the position they start from. `trades` is the whole history
 * in the order it was recorded.
 *
 * Quantity and cost can be corrected by hand without a trade, and when that happened is not
 * stored. While replaying the trades gives exactly what is stored, any trade can change.
 * Otherwise only the latest can, and only when nothing was corrected after it: either the
 * holding was not touched since, or the trade moved an account, which blocks corrections.
 */
export function editableHistory(
  holding: StoredHolding,
  trades: readonly TradeStep[],
): { start: Position; trades: readonly TradeStep[]; exact: boolean } {
  const held = { quantity: holding.quantity ?? 0n, cost: holding.costBasis ?? 0n };
  const replay = replayTrades(EMPTY, trades);
  const exact =
    replay !== null &&
    replay.end.quantity === held.quantity &&
    replay.end.cost === held.cost &&
    trades.every(
      (trade) => trade.type === 'BUY' || trade.realizedProfit === replay.realized.get(trade.id),
    );
  if (exact) return { start: EMPTY, trades, exact };

  const latest = trades.at(-1);
  const untouchedSince =
    latest && (latest.accountId !== null || holding.updatedAt <= latest.createdAt);
  return untouchedSince
    ? { start: undo(held, latest), trades: [latest], exact }
    : { start: held, trades: [], exact };
}
