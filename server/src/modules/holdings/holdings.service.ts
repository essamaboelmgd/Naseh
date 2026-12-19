import type { z } from 'zod';
import type { Holding, HoldingTrade, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { MAX_AMOUNT, divRound, ratioBp } from '../../lib/money.js';
import { dateKey, parseDateKey } from '../../lib/period.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import type { Market } from '../prices/market.js';
import type { PriceBook } from '../prices/prices.service.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type { createHoldingBody, tradeBody, updateHoldingBody } from './holdings.schemas.js';
import { QUANTITY_DECIMALS, QUANTITY_SCALE, formatQuantity, parseQuantity } from './quantity.js';
import { karatOf, profitBpOf, unitOf, valueHolding } from './valuation.js';
import { addValuations, valuationNumber as toNumber } from './valuation-amount.js';

type CreateInput = z.output<typeof createHoldingBody>;
type UpdateInput = z.output<typeof updateHoldingBody>;
type TradeInput = z.output<typeof tradeBody>;

const TRADES_SHOWN = 200;
const MAX_TERM_DAYS = 365 * 20;
const MAX_FUTURE_MS = 5 * 60_000;
const QUANTITY_KINDS = ['GOLD', 'STOCK', 'CRYPTO'] as const;
const MANUAL_KINDS = ['REAL_ESTATE', 'OTHER'] as const;

const isQuantityKind = (kind: Holding['kind']) =>
  (QUANTITY_KINDS as readonly string[]).includes(kind);
const isManualKind = (kind: Holding['kind']) => (MANUAL_KINDS as readonly string[]).includes(kind);

function invalid(field: string, reason: string, message: string): never {
  throw new AppError('VALIDATION_FAILED', message, { field, reason });
}

function assertNotFuture(value: string | undefined, field: string) {
  if (value && new Date(value).getTime() > Date.now() + MAX_FUTURE_MS) {
    invalid(field, 'IN_FUTURE', 'This date cannot be in the future');
  }
}

/** Parses a quantity for the unit of the holding; the unit decides how many decimals fit. */
function quantityFor(text: string, row: Pick<Holding, 'kind' | 'goldForm'>): bigint {
  const unit = unitOf(row);
  if (unit === 'NONE') invalid('quantity', 'NOT_ALLOWED', 'This kind of asset has no quantity');
  const decimals = QUANTITY_DECIMALS[unit];
  const scaled = parseQuantity(text, decimals);
  if (scaled === null) {
    invalid(
      'quantity',
      'INVALID',
      decimals === 0
        ? 'Quantity must be a positive whole number'
        : `Quantity must be positive with at most ${decimals} decimals`,
    );
  }
  return scaled;
}

/** Total cost from either an average per unit or a total; both rounded to the piastre. */
const costOf = (
  quantity: bigint,
  input: { averageCost?: number | undefined; totalCost?: number | undefined },
): bigint | undefined => {
  if (input.totalCost !== undefined) return BigInt(input.totalCost);
  if (input.averageCost !== undefined) {
    return divRound(quantity * BigInt(input.averageCost), QUANTITY_SCALE);
  }
  return undefined;
};

function assertSupportedCost(amount: bigint) {
  if (amount > BigInt(MAX_AMOUNT))
    invalid('totalAmount', 'TOO_LARGE', 'Amount exceeds the supported maximum');
}

const averageOf = (row: Holding): bigint | null =>
  row.quantity && row.quantity > 0n && row.costBasis !== null
    ? divRound(row.costBasis * QUANTITY_SCALE, row.quantity)
    : null;

export function presentHolding(row: Holding, market: Market, realized: bigint) {
  const valuation = valueHolding(row, market);
  const { certificate } = valuation;
  const average = averageOf(row);
  const marketName =
    row.kind === 'STOCK' || row.kind === 'CRYPTO'
      ? row.symbol && market.point(row.kind, row.symbol)?.name
      : null;
  return {
    id: row.id,
    currency: 'EGP' as const,
    kind: row.kind,
    name: row.name ?? marketName ?? row.symbol,
    symbol: row.symbol,
    karat: row.kind === 'GOLD' ? (karatOf(row) as 24 | 21 | 18) : null,
    goldForm: row.goldForm,
    unit: valuation.unit,
    quantity: row.quantity === null ? null : formatQuantity(row.quantity),
    averageCost: average === null ? null : toNumber(average),
    costBasis: row.costBasis === null ? null : toNumber(row.costBasis),
    unitPrice: valuation.unitPrice === null ? null : toNumber(valuation.unitPrice),
    value: toNumber(valuation.value),
    valueSource: valuation.source,
    valueAsOf: valuation.asOf?.toISOString() ?? null,
    priceStatus: valuation.priceStatus,
    profit: valuation.profit === null ? null : toNumber(valuation.profit),
    profitBp: profitBpOf(valuation.profit, row.costBasis),
    realizedProfit: toNumber(realized),
    dayChangeAmount:
      valuation.dayChangeAmount === null ? null : toNumber(valuation.dayChangeAmount),
    dayChangeBp: valuation.dayChangeBp,
    weekChangeBp: valuation.weekChangeBp,
    certificate:
      certificate && row.principal !== null && row.startDate && row.endDate
        ? {
            principal: toNumber(row.principal),
            annualRateBp: row.annualRateBp ?? 0,
            startDate: dateKey(row.startDate),
            endDate: dateKey(row.endDate),
            payoutFrequency: row.payoutFrequency ?? 'AT_MATURITY',
            status: certificate.status,
            termDays: certificate.termDays,
            elapsedDays: certificate.elapsedDays,
            daysToMaturity: certificate.daysToMaturity,
            accruedInterest: toNumber(certificate.accrued),
            paidInterest: toNumber(certificate.paid),
            unpaidInterest: toNumber(certificate.unpaid),
            totalInterest: toNumber(certificate.totalInterest),
            payoutAmount:
              certificate.payoutAmount === null ? null : toNumber(certificate.payoutAmount),
            monthlyIncome:
              certificate.monthlyIncome === null ? null : toNumber(certificate.monthlyIncome),
            lastPayoutDate: certificate.lastPayoutDate ? dateKey(certificate.lastPayoutDate) : null,
            nextPayoutDate: certificate.nextPayoutDate ? dateKey(certificate.nextPayoutDate) : null,
          }
        : null,
    note: row.note,
    closed: row.closedAt !== null,
    closedAt: row.closedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type PresentedHolding = ReturnType<typeof presentHolding>;

function presentTrade(trade: HoldingTrade) {
  return {
    id: trade.id,
    type: trade.type,
    accountId: trade.accountId,
    quantity: formatQuantity(trade.quantity),
    amount: toNumber(trade.amount),
    unitPrice: toNumber(divRound(trade.amount * QUANTITY_SCALE, trade.quantity)),
    realizedProfit: trade.realizedProfit === null ? null : toNumber(trade.realizedProfit),
    occurredAt: trade.occurredAt.toISOString(),
  };
}

function summarize(holdings: PresentedHolding[]) {
  const open = holdings.filter((holding) => !holding.closed);
  const withCost = open.filter((holding) => holding.costBasis !== null && holding.profit !== null);
  const invested = withCost.reduce((sum, holding) => addValuations(sum, holding.costBasis ?? 0), 0);
  const profit = withCost.reduce((sum, holding) => addValuations(sum, holding.profit ?? 0), 0);
  const kinds = new Map<string, { count: number; value: number }>();
  for (const holding of open) {
    const entry = kinds.get(holding.kind) ?? { count: 0, value: 0 };
    kinds.set(holding.kind, {
      count: entry.count + 1,
      value: addValuations(entry.value, holding.value),
    });
  }
  return {
    count: open.length,
    value: open.reduce((sum, holding) => addValuations(sum, holding.value), 0),
    invested,
    profit,
    profitBp: ratioBp(BigInt(profit), BigInt(invested)),
    realizedProfit: holdings.reduce(
      (sum, holding) => addValuations(sum, holding.realizedProfit),
      0,
    ),
    dayChangeAmount: open.reduce(
      (sum, holding) => addValuations(sum, holding.dayChangeAmount ?? 0),
      0,
    ),
    monthlyFixedIncome: open.reduce(
      (sum, holding) =>
        holding.certificate?.status === 'MATURED'
          ? sum
          : addValuations(sum, holding.certificate?.monthlyIncome ?? 0),
      0,
    ),
    pricesStale: open.some(
      (holding) => holding.priceStatus === 'STALE' || holding.priceStatus === 'MISSING',
    ),
    byKind: [...kinds].map(([kind, entry]) => ({
      kind: kind as PresentedHolding['kind'],
      ...entry,
    })),
  };
}

interface Dependencies {
  db: Database;
  subscriptions: SubscriptionService;
  prices: PriceBook;
}

export function createHoldingService({ db, subscriptions, prices }: Dependencies) {
  async function owned(userId: string, id: string, client: Prisma.TransactionClient = db) {
    const row = await client.holding.findFirst({ where: { id, userId } });
    if (!row) throw new AppError('NOT_FOUND', 'Holding not found');
    return row;
  }

  async function linkedAccount(
    tx: Prisma.TransactionClient,
    userId: string,
    accountId: string | undefined,
    amount: bigint,
  ) {
    if (!accountId) return;
    if (amount <= 0n || amount > BigInt(MAX_AMOUNT)) {
      invalid(
        'accountId',
        'INVALID_AMOUNT',
        'An account-linked trade requires a positive supported amount',
      );
    }
    await lockRow(tx, 'Account', accountId);
    const account = await tx.account.findFirst({
      where: { id: accountId, userId, archivedAt: null },
    });
    if (!account) throw new AppError('NOT_FOUND', 'Active account not found');
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { currency: true },
    });
    if (account.currency !== 'EGP' || user.currency !== 'EGP') {
      invalid(
        'accountId',
        'CURRENCY_MISMATCH',
        'Account-linked holdings require an EGP account and profile',
      );
    }
  }

  async function assertUnlinked(tx: Prisma.TransactionClient, id: string) {
    if (await tx.holdingTrade.count({ where: { holdingId: id, accountId: { not: null } } })) {
      throw new AppError('CONFLICT', 'This holding has account-linked trades');
    }
  }

  async function realizedByHolding(holdingIds: string[], client: Prisma.TransactionClient = db) {
    if (holdingIds.length === 0) return new Map<string, bigint>();
    const sums = await client.holdingTrade.groupBy({
      by: ['holdingId'],
      where: { holdingId: { in: holdingIds }, type: 'SELL' },
      _sum: { realizedProfit: true },
    });
    return new Map(sums.map((entry) => [entry.holdingId, entry._sum.realizedProfit ?? 0n]));
  }

  async function presentAll(
    rows: Holding[],
    market: Market,
    client: Prisma.TransactionClient = db,
  ) {
    const realized = await realizedByHolding(
      rows.map((row) => row.id),
      client,
    );
    return rows.map((row) => presentHolding(row, market, realized.get(row.id) ?? 0n));
  }

  /** Every open holding, valued. Net worth and the gold screen read this. */
  async function openHoldings(
    userId: string,
    market: Market,
    client: Prisma.TransactionClient = db,
  ) {
    const rows = await client.holding.findMany({
      where: { userId, closedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return presentAll(rows, market, client);
  }

  async function list(userId: string, kinds: Holding['kind'][], includeClosed: boolean) {
    const [rows, market] = await Promise.all([
      db.holding.findMany({
        where: {
          userId,
          ...(kinds.length > 0 ? { kind: { in: kinds } } : {}),
          ...(includeClosed ? {} : { closedAt: null }),
        },
        orderBy: { createdAt: 'asc' },
      }),
      prices.market(),
    ]);
    const holdings = await presentAll(rows, market);
    return { holdings, summary: summarize(holdings) };
  }

  async function detail(userId: string, id: string) {
    const row = await owned(userId, id);
    const [trades, market] = await Promise.all([
      db.holdingTrade.findMany({
        where: { holdingId: id },
        orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
        take: TRADES_SHOWN,
      }),
      prices.market(),
    ]);
    const [holding] = await presentAll([row], market);
    return { holding: holding as PresentedHolding, trades: trades.map(presentTrade) };
  }

  function buildData(userId: string, input: CreateInput): Prisma.HoldingUncheckedCreateInput {
    const now = new Date();
    switch (input.kind) {
      case 'GOLD': {
        const form = input.goldForm;
        if (form === 'GRAMS' && input.karat === undefined) {
          invalid('karat', 'REQUIRED', 'Which karat is it: 24, 21 or 18?');
        }
        if (form === 'POUND' && input.karat !== undefined && input.karat !== 21) {
          invalid('karat', 'NOT_ALLOWED', 'A gold pound is always 21 karat');
        }
        const quantity = quantityFor(input.quantity, { kind: 'GOLD', goldForm: form });
        return {
          userId,
          kind: 'GOLD',
          name: input.name ?? null,
          goldForm: form,
          karat: form === 'POUND' ? 21 : (input.karat ?? 21),
          quantity,
          costBasis: costOf(quantity, input) ?? 0n,
          note: input.note ?? null,
          createdAt: input.boughtAt ? new Date(input.boughtAt) : now,
        };
      }
      case 'STOCK':
      case 'CRYPTO': {
        const quantity = quantityFor(input.quantity, { kind: input.kind, goldForm: null });
        return {
          userId,
          kind: input.kind,
          name: input.name ?? null,
          symbol: input.symbol,
          quantity,
          costBasis: costOf(quantity, input) ?? 0n,
          note: input.note ?? null,
          createdAt: input.boughtAt ? new Date(input.boughtAt) : now,
        };
      }
      case 'CERTIFICATE': {
        const start = parseDateKey(input.startDate);
        const end = parseDateKey(input.endDate);
        const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
        if (days < 1)
          invalid('endDate', 'BEFORE_START', 'The end date must be after the start date');
        if (days > MAX_TERM_DAYS)
          invalid('endDate', 'TOO_LONG', 'A certificate lasts at most 20 years');
        return {
          userId,
          kind: 'CERTIFICATE',
          name: input.name,
          principal: BigInt(input.principal),
          costBasis: BigInt(input.principal),
          annualRateBp: input.annualRateBp,
          startDate: start,
          endDate: end,
          payoutFrequency: input.payoutFrequency,
          note: input.note ?? null,
        };
      }
      default:
        return {
          userId,
          kind: input.kind,
          name: input.name,
          manualValue: BigInt(input.manualValue),
          valueUpdatedAt: now,
          costBasis: input.totalCost === undefined ? null : BigInt(input.totalCost),
          note: input.note ?? null,
        };
    }
  }

  async function create(userId: string, input: CreateInput) {
    if ('boughtAt' in input) assertNotFuture(input.boughtAt, 'boughtAt');
    const data = buildData(userId, input);
    if (typeof data.costBasis === 'bigint') assertSupportedCost(data.costBasis);
    const market = await prices.market();
    const row = await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await subscriptions.assertWithinQuota(
        userId,
        'holdings',
        await tx.holding.count({ where: { userId, closedAt: null } }),
        tx,
      );
      const created = await tx.holding.create({ data });
      presentHolding(created, market, 0n);
      if (isQuantityKind(created.kind) && created.quantity !== null) {
        const accountId = 'accountId' in input ? input.accountId : undefined;
        await linkedAccount(tx, userId, accountId, created.costBasis ?? 0n);
        await tx.holdingTrade.create({
          data: {
            holdingId: created.id,
            accountId,
            type: 'BUY',
            quantity: created.quantity,
            amount: created.costBasis ?? 0n,
            occurredAt: created.createdAt,
          },
        });
      }
      return created;
    });
    return (await detail(userId, row.id)).holding;
  }

  function certificateChanges(row: Holding, input: UpdateInput): Prisma.HoldingUpdateInput {
    const start = input.startDate ? parseDateKey(input.startDate) : row.startDate;
    const end = input.endDate ? parseDateKey(input.endDate) : row.endDate;
    if (start && end) {
      const days = Math.round((end.getTime() - start.getTime()) / 86_400_000);
      if (days < 1) invalid('endDate', 'BEFORE_START', 'The end date must be after the start date');
      if (days > MAX_TERM_DAYS)
        invalid('endDate', 'TOO_LONG', 'A certificate lasts at most 20 years');
    }
    return {
      ...(input.principal === undefined
        ? {}
        : { principal: BigInt(input.principal), costBasis: BigInt(input.principal) }),
      ...(input.annualRateBp === undefined ? {} : { annualRateBp: input.annualRateBp }),
      ...(input.startDate ? { startDate: start } : {}),
      ...(input.endDate ? { endDate: end } : {}),
      ...(input.payoutFrequency ? { payoutFrequency: input.payoutFrequency } : {}),
    };
  }

  function assertAllowed(row: Holding, input: UpdateInput) {
    const certificateOnly = [
      'principal',
      'annualRateBp',
      'startDate',
      'endDate',
      'payoutFrequency',
    ] as const;
    const touchedCertificate = certificateOnly.find((field) => input[field] !== undefined);
    if (touchedCertificate && row.kind !== 'CERTIFICATE') {
      invalid(touchedCertificate, 'NOT_ALLOWED', 'Only certificates have these terms');
    }
    if (input.manualValue !== undefined && !isManualKind(row.kind)) {
      invalid('manualValue', 'NOT_ALLOWED', 'Only real estate and other assets are valued by hand');
    }
    const perUnit = input.quantity !== undefined || input.averageCost !== undefined;
    if (perUnit && !isQuantityKind(row.kind)) {
      invalid('quantity', 'NOT_ALLOWED', 'This kind of asset has no quantity');
    }
    if (input.totalCost !== undefined && !isQuantityKind(row.kind) && !isManualKind(row.kind)) {
      invalid('totalCost', 'NOT_ALLOWED', 'The cost of a certificate is its principal');
    }
    if (input.closed !== undefined && isQuantityKind(row.kind)) {
      invalid('closed', 'NOT_ALLOWED', 'Sell the holding to close it');
    }
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const market = await prices.market();
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      const row = await owned(userId, id, tx);
      if (
        input.quantity !== undefined ||
        input.averageCost !== undefined ||
        input.totalCost !== undefined
      )
        await assertUnlinked(tx, id);
      if (row.closedAt && input.closed !== false) {
        throw new AppError('CONFLICT', 'This holding is closed');
      }
      assertAllowed(row, input);
      if (input.closed === false && row.closedAt) {
        await subscriptions.assertWithinQuota(
          userId,
          'holdings',
          await tx.holding.count({ where: { userId, closedAt: null } }),
          tx,
        );
      }

      const data: Prisma.HoldingUpdateInput = {
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.note === undefined ? {} : { note: input.note }),
        ...(row.kind === 'CERTIFICATE' ? certificateChanges(row, input) : {}),
        ...(input.closed === undefined ? {} : { closedAt: input.closed ? new Date() : null }),
      };
      if (input.manualValue !== undefined) {
        data.manualValue = BigInt(input.manualValue);
        data.valueUpdatedAt = new Date();
      }
      if (isQuantityKind(row.kind)) {
        const quantity =
          input.quantity === undefined ? row.quantity : quantityFor(input.quantity, row);
        if (input.quantity !== undefined) data.quantity = quantity;
        const cost = costOf(quantity ?? 0n, input);
        if (cost !== undefined) {
          assertSupportedCost(cost);
          data.costBasis = cost;
        }
      } else if (isManualKind(row.kind) && input.totalCost !== undefined) {
        data.costBasis = BigInt(input.totalCost);
      }
      const updated = await tx.holding.update({ where: { id }, data });
      presentHolding(updated, market, 0n);
    });
    return (await detail(userId, id)).holding;
  }

  async function remove(userId: string, id: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'Holding', id);
      await owned(userId, id, tx);
      await assertUnlinked(tx, id);
      await tx.holding.delete({ where: { id } });
    });
  }

  async function quantityHolding(userId: string, id: string, tx: Prisma.TransactionClient) {
    await lockRow(tx, 'Holding', id);
    const row = await owned(userId, id, tx);
    if (!isQuantityKind(row.kind) || row.quantity === null) {
      invalid('holding', 'NOT_ALLOWED', 'Only gold, stocks and crypto are bought and sold');
    }
    if (row.closedAt) throw new AppError('CONFLICT', 'This holding is closed');
    return { ...row, quantity: row.quantity };
  }

  const tradeAmount = (quantity: bigint, input: TradeInput) =>
    input.totalAmount === undefined
      ? divRound(quantity * BigInt(input.unitPrice ?? 0), QUANTITY_SCALE)
      : BigInt(input.totalAmount);

  async function buy(userId: string, id: string, input: TradeInput) {
    assertNotFuture(input.occurredAt, 'occurredAt');
    const market = await prices.market();
    await db.$transaction(async (tx) => {
      if (input.accountId) await lockRow(tx, 'User', userId);
      const row = await quantityHolding(userId, id, tx);
      const quantity = quantityFor(input.quantity, row);
      const amount = tradeAmount(quantity, input);
      quantityFor(formatQuantity(row.quantity + quantity), row);
      assertSupportedCost((row.costBasis ?? 0n) + amount);
      await linkedAccount(tx, userId, input.accountId, amount);
      const updated = await tx.holding.update({
        where: { id },
        data: { quantity: row.quantity + quantity, costBasis: (row.costBasis ?? 0n) + amount },
      });
      presentHolding(updated, market, 0n);
      await tx.holdingTrade.create({
        data: {
          holdingId: id,
          accountId: input.accountId,
          type: 'BUY',
          quantity,
          amount,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
      });
    });
    return detail(userId, id);
  }

  async function sell(userId: string, id: string, input: TradeInput) {
    assertNotFuture(input.occurredAt, 'occurredAt');
    const market = await prices.market();
    await db.$transaction(async (tx) => {
      if (input.accountId) await lockRow(tx, 'User', userId);
      const row = await quantityHolding(userId, id, tx);
      const quantity = quantityFor(input.quantity, row);
      if (quantity > row.quantity) {
        invalid('quantity', 'EXCEEDS_HELD', 'You cannot sell more than you hold');
      }
      const proceeds = tradeAmount(quantity, input);
      assertSupportedCost(proceeds);
      const cost = row.costBasis ?? 0n;
      const costSold = quantity === row.quantity ? cost : divRound(cost * quantity, row.quantity);
      const remaining = row.quantity - quantity;
      await linkedAccount(tx, userId, input.accountId, proceeds);
      const updated = await tx.holding.update({
        where: { id },
        data: {
          quantity: remaining,
          costBasis: cost - costSold,
          closedAt: remaining === 0n ? new Date() : null,
        },
      });
      presentHolding(updated, market, 0n);
      await tx.holdingTrade.create({
        data: {
          holdingId: id,
          accountId: input.accountId,
          type: 'SELL',
          quantity,
          amount: proceeds,
          realizedProfit: proceeds - costSold,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        },
      });
    });
    return detail(userId, id);
  }

  return { list, detail, create, update, remove, buy, sell, openHoldings, presentAll };
}

export type HoldingService = ReturnType<typeof createHoldingService>;
