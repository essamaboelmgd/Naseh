import type { z } from 'zod';
import type { AlertDirection, PriceKind } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { toNumber } from '../../lib/money.js';
import type { Database } from '../../lib/prisma.js';
import { GOLD_ALERT_SYMBOLS, MILLI, type Market } from './market.js';
import type { QuoteInput } from './price-source.js';
import type { createAlertBody, updateAlertBody } from './prices.schemas.js';
import type { PriceBook } from './prices.service.js';

/** More than this is not a watch list, it is noise; the limit is the same on every plan. */
export const MAX_ALERTS_PER_USER = 20;
const EVENTS_SHOWN = 50;

type CreateInput = z.output<typeof createAlertBody>;
type UpdateInput = z.output<typeof updateAlertBody>;

export const isMet = (direction: AlertDirection, price: bigint, target: bigint) =>
  direction === 'ABOVE' ? price >= target : price <= target;

interface AlertRow {
  id: string;
  kind: PriceKind;
  symbol: string;
  direction: AlertDirection;
  target: bigint;
  enabled: boolean;
  triggeredAt: Date | null;
  triggeredPrice: bigint | null;
  createdAt: Date;
}

function presentAlert(row: AlertRow, market: Market) {
  const point = market.priceOf(row.kind, row.symbol);
  return {
    id: row.id,
    kind: row.kind,
    symbol: row.symbol,
    name: point?.name ?? null,
    direction: row.direction,
    target: toNumber(row.target),
    enabled: row.enabled,
    status: row.triggeredAt
      ? ('TRIGGERED' as const)
      : row.enabled
        ? ('ACTIVE' as const)
        : ('PAUSED' as const),
    currentPrice: point ? toNumber(point.price) : null,
    priceStale: point?.stale ?? false,
    triggeredAt: row.triggeredAt?.toISOString() ?? null,
    triggeredPrice: row.triggeredPrice === null ? null : toNumber(row.triggeredPrice),
    createdAt: row.createdAt.toISOString(),
  };
}

export function createAlertService(db: Database, prices: PriceBook, stocksEnabled: boolean) {
  async function owned(userId: string, id: string) {
    const row = await db.priceAlert.findFirst({ where: { id, userId } });
    if (!row) throw new AppError('NOT_FOUND', 'Price alert not found');
    return row;
  }

  function assertNotMet(
    market: Market,
    kind: PriceKind,
    symbol: string,
    direction: AlertDirection,
    target: bigint,
  ) {
    const point = market.priceOf(kind, symbol);
    if (point && isMet(direction, point.milliPrice, target * MILLI)) {
      throw new AppError('VALIDATION_FAILED', 'The price is already past this target', {
        field: 'target',
        reason: 'ALREADY_MET',
        currentPrice: toNumber(point.price),
      });
    }
  }

  async function list(userId: string) {
    const [rows, market] = await Promise.all([
      db.priceAlert.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
      prices.market(),
    ]);
    return { alerts: rows.map((row) => presentAlert(row, market)) };
  }

  async function create(userId: string, input: CreateInput) {
    if (input.kind === 'STOCK' && !stocksEnabled)
      throw new AppError('COMING_SOON', 'Stocks are coming soon');
    const existing = await db.priceAlert.count({ where: { userId } });
    if (existing >= MAX_ALERTS_PER_USER) {
      throw new AppError('CONFLICT', `You can keep up to ${MAX_ALERTS_PER_USER} price alerts`, {
        limit: MAX_ALERTS_PER_USER,
      });
    }
    const target = BigInt(input.target);
    const market = await prices.market();
    assertNotMet(market, input.kind, input.symbol, input.direction, target);
    const row = await db.priceAlert.create({
      data: {
        userId,
        kind: input.kind,
        symbol: input.symbol,
        direction: input.direction,
        target,
      },
    });
    return presentAlert(row, market);
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const current = await owned(userId, id);
    const direction = input.direction ?? current.direction;
    const target = input.target === undefined ? current.target : BigInt(input.target);
    const enabled = input.enabled ?? current.enabled;
    const changedTerms = direction !== current.direction || target !== current.target;
    const rearm = changedTerms || (input.enabled === true && current.triggeredAt !== null);
    const market = await prices.market();
    if (rearm && enabled) assertNotMet(market, current.kind, current.symbol, direction, target);
    const row = await db.priceAlert.update({
      where: { id },
      data: {
        direction,
        target,
        enabled,
        ...(rearm ? { triggeredAt: null, triggeredPrice: null } : {}),
      },
    });
    return presentAlert(row, market);
  }

  async function remove(userId: string, id: string) {
    await owned(userId, id);
    await db.priceAlert.delete({ where: { id } });
  }

  async function events(userId: string) {
    const rows = await db.priceAlertEvent.findMany({
      where: { userId },
      orderBy: { occurredAt: 'desc' },
      take: EVENTS_SHOWN,
    });
    return {
      events: rows.map((row) => ({
        id: row.id,
        alertId: row.alertId,
        kind: row.kind,
        symbol: row.symbol,
        direction: row.direction,
        target: toNumber(row.target),
        price: toNumber(row.price),
        occurredAt: row.occurredAt.toISOString(),
      })),
    };
  }

  /**
   * Fires every armed alert whose instrument was just updated and whose target is met.
   * A gold update touches all karats. Returns how many fired.
   */
  async function evaluate(updated: readonly QuoteInput[], market: Market): Promise<number> {
    const stockLike = updated.filter((quote) => quote.kind !== 'GOLD');
    const goldUpdated = updated.some((quote) => quote.kind === 'GOLD');
    const armed = await db.priceAlert.findMany({
      where: {
        enabled: true,
        triggeredAt: null,
        OR: [
          ...(goldUpdated ? [{ kind: 'GOLD' as const, symbol: { in: GOLD_ALERT_SYMBOLS } }] : []),
          ...stockLike.map((quote) => ({ kind: quote.kind, symbol: quote.symbol })),
        ],
      },
    });

    let fired = 0;
    for (const alert of armed) {
      const point = market.priceOf(alert.kind, alert.symbol);
      if (!point || !isMet(alert.direction, point.milliPrice, alert.target * MILLI)) continue;
      const claimed = await db.priceAlert.updateMany({
        where: { id: alert.id, triggeredAt: null },
        data: { triggeredAt: market.now, triggeredPrice: point.price },
      });
      if (claimed.count === 0) continue;
      await db.priceAlertEvent.create({
        data: {
          alertId: alert.id,
          userId: alert.userId,
          kind: alert.kind,
          symbol: alert.symbol,
          direction: alert.direction,
          target: alert.target,
          price: point.price,
          occurredAt: market.now,
        },
      });
      fired += 1;
    }
    return fired;
  }

  return { list, create, update, remove, events, evaluate };
}

export type AlertService = ReturnType<typeof createAlertService>;
