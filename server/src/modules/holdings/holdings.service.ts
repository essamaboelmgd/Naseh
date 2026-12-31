import type { z } from 'zod';
import type {
  CertificateRedemption,
  Holding,
  HoldingTrade,
  HoldingYield,
  Prisma,
} from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { MAX_AMOUNT, divRound, ratioBp } from '../../lib/money.js';
import { dateKey, daysBetween, parseDateKey, startOfToday } from '../../lib/period.js';
import { lockRow } from '../../lib/row-lock.js';
import type { Database } from '../../lib/prisma.js';
import type { Market } from '../prices/market.js';
import type { PriceBook } from '../prices/prices.service.js';
import type { SubscriptionService } from '../subscriptions/subscriptions.service.js';
import type {
  createHoldingBody,
  createInvestmentTypeBody,
  recordYieldBody,
  redeemCertificateBody,
  tradeBody,
  updateHoldingBody,
  updateInvestmentTypeBody,
  updateTradeBody,
  voidYieldBody,
} from './holdings.schemas.js';
import { QUANTITY_DECIMALS, QUANTITY_SCALE, formatQuantity, parseQuantity } from './quantity.js';
import { createTradeCorrections, recordedTrades } from './trade-corrections.js';
import { costOfSale, editableHistory } from './trade-history.js';
import { karatOf, profitBpOf, unitOf, valueHolding, yieldTermsOf } from './valuation.js';
import { compoundedValue, yieldPeriods } from './yield-schedule.js';
import { addValuations, valuationNumber as toNumber } from './valuation-amount.js';

type CreateInput = z.output<typeof createHoldingBody>;
type UpdateInput = z.output<typeof updateHoldingBody>;
type TradeInput = z.output<typeof tradeBody>;

const TRADES_SHOWN = 200;
const MAX_TERM_DAYS = 365 * 20;
const MAX_FUTURE_MS = 5 * 60_000;
const QUANTITY_KINDS = ['GOLD', 'STOCK', 'CRYPTO'] as const;
const MANUAL_KINDS = ['REAL_ESTATE', 'OTHER', 'FUND'] as const;
const RATE_KINDS = ['CERTIFICATE', 'YIELD_PRODUCT'] as const;
const MAX_YIELD_PRODUCT_AGE_DAYS = 365 * 20;

const isQuantityKind = (kind: Holding['kind']) =>
  (QUANTITY_KINDS as readonly string[]).includes(kind);
const isManualKind = (kind: Holding['kind']) => (MANUAL_KINDS as readonly string[]).includes(kind);
const isRateKind = (kind: Holding['kind']) => (RATE_KINDS as readonly string[]).includes(kind);

interface YieldSetup {
  kind: Holding['kind'];
  payoutFrequency: Holding['payoutFrequency'];
  yieldHandling: Holding['yieldHandling'];
  payoutAccountId: string | null;
}

/** Which interest handling a kind of holding can have, and what each handling needs. */
function assertYieldSetup(setup: YieldSetup) {
  const { kind, payoutFrequency, yieldHandling, payoutAccountId } = setup;
  if (!isRateKind(kind)) {
    if (yieldHandling !== 'MANUAL' || payoutAccountId) {
      invalid('yieldHandling', 'NOT_ALLOWED', 'Only certificates and yield products earn interest');
    }
    return;
  }
  if (kind === 'CERTIFICATE' && payoutFrequency === 'DAILY') {
    invalid('payoutFrequency', 'NOT_ALLOWED', 'A certificate pays monthly or less often');
  }
  if (kind === 'YIELD_PRODUCT') {
    if (payoutFrequency !== 'DAILY' && payoutFrequency !== 'MONTHLY') {
      invalid('payoutFrequency', 'NOT_ALLOWED', 'A yield product accrues daily or monthly');
    }
    if (yieldHandling === 'MANUAL') {
      invalid(
        'yieldHandling',
        'NOT_ALLOWED',
        'Choose to pay out the interest or add it to the value',
      );
    }
  }
  if (yieldHandling === 'COMPOUND' && payoutFrequency === 'AT_MATURITY') {
    invalid(
      'yieldHandling',
      'NOT_ALLOWED',
      'Interest paid at maturity cannot be added along the way',
    );
  }
  if (yieldHandling === 'PAYOUT' && kind === 'YIELD_PRODUCT' && payoutFrequency === 'DAILY') {
    invalid('yieldHandling', 'NOT_ALLOWED', 'A daily product adds its interest to the value');
  }
  if (yieldHandling === 'PAYOUT' && !payoutAccountId) {
    invalid('payoutAccountId', 'REQUIRED', 'Choose the account that receives the interest');
  }
  if (yieldHandling !== 'PAYOUT' && payoutAccountId) {
    invalid('payoutAccountId', 'NOT_ALLOWED', 'Only paid-out interest goes to an account');
  }
}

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

export function presentHolding(
  row: Holding,
  market: Market,
  realized: bigint,
  cashYield = 0n,
  reinvestedYield = 0n,
  redemption?: CertificateRedemption,
) {
  const valuation = valueHolding(row, market);
  const certificate = !row.closedAt || redemption ? valuation.certificate : null;
  const principalLoss = redemption ? (row.principal ?? 0n) - redemption.amount : 0n;
  const paysOutInterest =
    (row.kind === 'CERTIFICATE' || row.kind === 'YIELD_PRODUCT') &&
    !row.closedAt &&
    row.yieldHandling !== 'COMPOUND';
  const profit = redemption
    ? cashYield - principalLoss
    : paysOutInterest
      ? cashYield
      : valuation.profit;
  const average = averageOf(row);
  const marketName =
    row.kind === 'STOCK' || row.kind === 'CRYPTO'
      ? row.symbol && market.point(row.kind, row.symbol)?.name
      : null;
  return {
    id: row.id,
    currency: 'EGP' as const,
    kind: row.kind,
    investmentTypeId: row.investmentTypeId,
    platform: row.platform,
    yieldHandling: row.yieldHandling,
    payoutAccountId: row.payoutAccountId,
    yieldProduct:
      valuation.yieldProduct && row.principal !== null && row.startDate
        ? {
            principal: toNumber(row.principal),
            annualRateBp: row.annualRateBp ?? 0,
            startDate: dateKey(row.startDate),
            payoutFrequency: row.payoutFrequency ?? 'MONTHLY',
            accruedInterest: toNumber(valuation.yieldProduct.accrued),
            nextPeriodDate: valuation.yieldProduct.nextPeriodDate
              ? dateKey(valuation.yieldProduct.nextPeriodDate)
              : null,
            nextPeriodInterest:
              valuation.yieldProduct.nextPeriodInterest === null
                ? null
                : toNumber(valuation.yieldProduct.nextPeriodInterest),
          }
        : null,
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
    valueSource: redemption ? ('CERTIFICATE' as const) : valuation.source,
    valueAsOf: valuation.asOf?.toISOString() ?? null,
    priceStatus: valuation.priceStatus,
    profit: profit === null ? null : toNumber(profit),
    profitBp: profitBpOf(profit, row.costBasis),
    realizedProfit: toNumber(redemption ? realized + cashYield - principalLoss : realized),
    cashYield: toNumber(cashYield),
    reinvestedYield: toNumber(reinvestedYield),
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
            status: redemption ? ('REDEEMED' as const) : certificate.status,
            termDays: certificate.termDays,
            elapsedDays: certificate.elapsedDays,
            daysToMaturity: redemption ? 0 : certificate.daysToMaturity,
            accruedInterest: toNumber(certificate.accrued),
            paidInterest: toNumber(cashYield),
            scheduledPaidInterest: toNumber(certificate.paid),
            unpaidInterest: toNumber(
              !redemption && certificate.accrued > cashYield ? certificate.accrued - cashYield : 0n,
            ),
            totalInterest: toNumber(certificate.totalInterest),
            payoutAmount:
              redemption || certificate.payoutAmount === null
                ? null
                : toNumber(certificate.payoutAmount),
            monthlyIncome:
              redemption || certificate.monthlyIncome === null
                ? null
                : toNumber(certificate.monthlyIncome),
            lastPayoutDate: certificate.lastPayoutDate ? dateKey(certificate.lastPayoutDate) : null,
            nextPayoutDate:
              !redemption && certificate.nextPayoutDate
                ? dateKey(certificate.nextPayoutDate)
                : null,
          }
        : null,
    redemption: redemption
      ? {
          amount: toNumber(redemption.amount),
          accountId: redemption.accountId,
          occurredAt: redemption.occurredAt.toISOString(),
          principalLoss: toNumber(principalLoss),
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

function presentTrade(trade: HoldingTrade, editable: boolean) {
  return {
    id: trade.id,
    type: trade.type,
    accountId: trade.accountId,
    quantity: formatQuantity(trade.quantity),
    amount: toNumber(trade.amount),
    unitPrice: toNumber(divRound(trade.amount * QUANTITY_SCALE, trade.quantity)),
    realizedProfit: trade.realizedProfit === null ? null : toNumber(trade.realizedProfit),
    occurredAt: trade.occurredAt.toISOString(),
    editable,
  };
}

function presentYield(row: HoldingYield) {
  return {
    id: row.id,
    disposition: row.disposition,
    amount: toNumber(row.amount),
    accountId: row.accountId,
    occurredAt: row.occurredAt.toISOString(),
  };
}

function summarize(holdings: PresentedHolding[]) {
  const open = holdings.filter((holding) => !holding.closed);
  const costOf = (rows: PresentedHolding[]) =>
    rows.reduce((sum, holding) => addValuations(sum, holding.costBasis ?? 0), 0);
  const measured = open.filter((holding) => holding.costBasis !== null && holding.profit !== null);
  const profit = measured.reduce((sum, holding) => addValuations(sum, holding.profit ?? 0), 0);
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
    invested: costOf(open),
    profit,
    profitBp: ratioBp(BigInt(profit), BigInt(costOf(measured))),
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
        holding.certificate?.status !== 'ACTIVE'
          ? sum
          : addValuations(sum, holding.certificate.monthlyIncome ?? 0),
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
  stocksEnabled: boolean;
  db: Database;
  subscriptions: SubscriptionService;
  prices: PriceBook;
}

export function createHoldingService({ db, subscriptions, prices, stocksEnabled }: Dependencies) {
  async function investmentTypes() {
    const types = await db.investmentType.findMany({ orderBy: [{ nameAr: 'asc' }, { id: 'asc' }] });
    return { types };
  }

  /** Rates and payout schedules only mean something for kinds that earn interest. */
  function assertTypeTerms(
    kind: Holding['kind'],
    rate: number | null | undefined,
    options: Holding['payoutFrequency'][],
  ) {
    if (!isRateKind(kind) && (rate != null || options.length > 0)) {
      invalid('payoutOptions', 'NOT_ALLOWED', 'Only certificates and yield products have rates');
    }
    if (new Set(options).size !== options.length) {
      invalid('payoutOptions', 'DUPLICATE', 'List each payout option once');
    }
    const allowed =
      kind === 'YIELD_PRODUCT'
        ? ['DAILY', 'MONTHLY']
        : ['MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL', 'AT_MATURITY'];
    if (options.some((option) => !allowed.includes(option ?? ''))) {
      invalid('payoutOptions', 'NOT_ALLOWED', 'This payout option does not exist for this kind');
    }
  }

  async function createInvestmentType(input: z.output<typeof createInvestmentTypeBody>) {
    const payoutOptions = input.payoutOptions ?? [];
    assertTypeTerms(input.kind, input.defaultAnnualRateBp, payoutOptions);
    return db.investmentType.create({
      data: {
        kind: input.kind,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        defaultAnnualRateBp: input.defaultAnnualRateBp ?? null,
        payoutOptions,
      },
    });
  }

  async function updateInvestmentType(
    id: string,
    input: z.output<typeof updateInvestmentTypeBody>,
  ) {
    const current = await db.investmentType.findUnique({ where: { id } });
    if (!current) throw new AppError('NOT_FOUND', 'Investment type not found');
    assertTypeTerms(
      current.kind,
      input.defaultAnnualRateBp === undefined
        ? current.defaultAnnualRateBp
        : input.defaultAnnualRateBp,
      input.payoutOptions ?? current.payoutOptions,
    );
    return db.investmentType.update({ where: { id }, data: input });
  }

  async function assertInvestmentType(
    tx: Prisma.TransactionClient,
    kind: Holding['kind'],
    id?: string | null,
  ) {
    if (!id) return;
    const [type] = await tx.$queryRaw<
      { kind: Holding['kind']; active: boolean }[]
    >`SELECT "kind", "active" FROM "InvestmentType" WHERE "id" = ${id}::uuid FOR SHARE`;
    if (!type || !type.active || type.kind !== kind)
      invalid(
        'investmentTypeId',
        'INVALID',
        'Select an active investment type for this holding kind',
      );
  }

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
    allowArchived = false,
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
      where: { id: accountId, userId, ...(allowArchived ? {} : { archivedAt: null }) },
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
    if (await tx.holdingYield.count({ where: { holdingId: id } })) {
      throw new AppError('CONFLICT', 'This holding has recorded distributions');
    }
    if (await tx.certificateRedemption.findUnique({ where: { holdingId: id } })) {
      throw new AppError('CONFLICT', 'This certificate has been redeemed');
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
    const ids = rows.map((row) => row.id);
    const [realized, yields, redemptions] = await Promise.all([
      realizedByHolding(ids, client),
      client.holdingYield.groupBy({
        by: ['holdingId', 'disposition'],
        where: { holdingId: { in: ids } },
        _sum: { amount: true },
      }),
      client.certificateRedemption.findMany({ where: { holdingId: { in: ids } } }),
    ]);
    const redemptionByHolding = new Map(redemptions.map((entry) => [entry.holdingId, entry]));
    const totals = new Map(
      yields.map((entry) => [`${entry.holdingId}:${entry.disposition}`, entry._sum.amount ?? 0n]),
    );
    return rows.map((row) =>
      presentHolding(
        row,
        market,
        realized.get(row.id) ?? 0n,
        totals.get(`${row.id}:CASH`),
        totals.get(`${row.id}:REINVESTED`),
        redemptionByHolding.get(row.id),
      ),
    );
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

  /**
   * Records the interest that has fallen due since payout was switched on, into the chosen
   * account. Safe to call at any time and from many requests at once: each due date is stored
   * once (`HoldingYield.scheduledFor`), so a repeat or a race records nothing twice.
   */
  async function settleDuePayouts(userId?: string, now = new Date()) {
    const rows = await db.holding.findMany({
      where: {
        ...(userId ? { userId } : {}),
        closedAt: null,
        yieldHandling: 'PAYOUT',
        payoutAccountId: { not: null },
        yieldAutoSince: { not: null },
        kind: { in: [...RATE_KINDS] },
      },
      include: { payoutAccount: { select: { currency: true, archivedAt: true } } },
    });
    const data: Prisma.HoldingYieldCreateManyInput[] = [];
    for (const row of rows) {
      const terms = yieldTermsOf(row);
      const since = row.yieldAutoSince;
      if (!terms || !since || !row.payoutAccount) continue;
      if (row.payoutAccount.archivedAt || row.payoutAccount.currency !== 'EGP') continue;
      for (const period of yieldPeriods(terms, 'PAYOUT', now)) {
        if (period.date <= since || period.interest <= 0n) continue;
        data.push({
          holdingId: row.id,
          accountId: row.payoutAccountId,
          disposition: 'CASH',
          amount: period.interest,
          occurredAt: period.date,
          scheduledFor: period.date,
        });
      }
    }
    if (data.length > 0) await db.holdingYield.createMany({ data, skipDuplicates: true });
  }

  async function list(userId: string, kinds: Holding['kind'][], includeClosed: boolean) {
    await settleDuePayouts(userId);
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
    await settleDuePayouts(userId);
    const row = await owned(userId, id);
    const [trades, market, yields] = await Promise.all([
      recordedTrades(db, id),
      prices.market(),
      db.holdingYield.findMany({
        where: { holdingId: id, amount: { gt: 0n } },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: TRADES_SHOWN,
      }),
    ]);
    const [holding] = await presentAll([row], market);
    const editable = new Set(editableHistory(row, trades).trades.map((trade) => trade.id));
    const newestFirst = [...trades]
      .reverse()
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, TRADES_SHOWN);
    return {
      holding: holding as PresentedHolding,
      trades: newestFirst.map((trade) => presentTrade(trade, editable.has(trade.id))),
      yields: yields.map(presentYield),
    };
  }

  function buildData(userId: string, input: CreateInput): Prisma.HoldingUncheckedCreateInput {
    return {
      ...kindData(userId, input),
      platform: input.platform ?? null,
    };
  }

  function kindData(userId: string, input: CreateInput): Prisma.HoldingUncheckedCreateInput {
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
      case 'YIELD_PRODUCT': {
        const start = parseDateKey(input.startDate);
        if (daysBetween(start, startOfToday()) > MAX_YIELD_PRODUCT_AGE_DAYS) {
          invalid('startDate', 'TOO_OLD', 'A yield product can start at most 20 years ago');
        }
        return {
          userId,
          kind: 'YIELD_PRODUCT',
          name: input.name,
          principal: BigInt(input.principal),
          costBasis: BigInt(input.principal),
          annualRateBp: input.annualRateBp,
          startDate: start,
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
          createdAt: input.boughtAt ? new Date(input.boughtAt) : now,
        };
    }
  }

  async function create(userId: string, input: CreateInput) {
    if (input.kind === 'STOCK' && !stocksEnabled)
      throw new AppError('COMING_SOON', 'Stocks are coming soon');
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
      await assertInvestmentType(tx, input.kind, input.investmentTypeId);
      const handling = 'yieldHandling' in input ? input.yieldHandling : undefined;
      const yieldSetup = {
        yieldHandling: handling ?? (input.kind === 'YIELD_PRODUCT' ? 'COMPOUND' : 'MANUAL'),
        payoutAccountId: ('payoutAccountId' in input ? input.payoutAccountId : undefined) ?? null,
      } as const;
      assertYieldSetup({
        kind: input.kind,
        payoutFrequency: data.payoutFrequency ?? null,
        ...yieldSetup,
      });
      if (yieldSetup.payoutAccountId) {
        await linkedAccount(tx, userId, yieldSetup.payoutAccountId, 1n);
      }
      const created = await tx.holding.create({
        data: {
          ...data,
          ...yieldSetup,
          yieldAutoSince: yieldSetup.yieldHandling === 'PAYOUT' ? new Date() : null,
          investmentTypeId: input.investmentTypeId,
        },
      });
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
    if (touchedCertificate && !isRateKind(row.kind)) {
      invalid(
        touchedCertificate,
        'NOT_ALLOWED',
        'Only certificates and yield products have these terms',
      );
    }
    if (input.endDate !== undefined && row.kind === 'YIELD_PRODUCT') {
      invalid('endDate', 'NOT_ALLOWED', 'A yield product has no end date');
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

  /** Switching interest handling, or its account, restarts the payout clock: nothing is backfilled. */
  async function yieldChanges(
    tx: Prisma.TransactionClient,
    userId: string,
    row: Holding,
    input: UpdateInput,
  ): Promise<Prisma.HoldingUncheckedUpdateInput> {
    const touched =
      input.yieldHandling !== undefined ||
      input.payoutAccountId !== undefined ||
      input.payoutFrequency !== undefined;
    if (!touched) return {};
    const yieldHandling = input.yieldHandling ?? row.yieldHandling;
    const payoutAccountId =
      yieldHandling === 'PAYOUT'
        ? input.payoutAccountId === undefined
          ? row.payoutAccountId
          : input.payoutAccountId
        : (input.payoutAccountId ?? null);
    assertYieldSetup({
      kind: row.kind,
      payoutFrequency: input.payoutFrequency ?? row.payoutFrequency,
      yieldHandling,
      payoutAccountId,
    });
    if (payoutAccountId && payoutAccountId !== row.payoutAccountId) {
      await linkedAccount(tx, userId, payoutAccountId, 1n);
    }
    const changed = yieldHandling !== row.yieldHandling || payoutAccountId !== row.payoutAccountId;
    return {
      yieldHandling,
      payoutAccountId,
      ...(changed ? { yieldAutoSince: yieldHandling === 'PAYOUT' ? new Date() : null } : {}),
    };
  }

  async function update(userId: string, id: string, input: UpdateInput) {
    const market = await prices.market();
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      const row = await owned(userId, id, tx);
      if (
        row.closedAt &&
        (await tx.certificateRedemption.findUnique({ where: { holdingId: id } }))
      ) {
        throw new AppError('CONFLICT', 'A redeemed certificate cannot be reopened or edited');
      }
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
      if (input.investmentTypeId !== undefined && input.investmentTypeId !== row.investmentTypeId) {
        await assertInvestmentType(tx, row.kind, input.investmentTypeId);
      }
      if (input.closed === false && row.closedAt) {
        await subscriptions.assertWithinQuota(
          userId,
          'holdings',
          await tx.holding.count({ where: { userId, closedAt: null } }),
          tx,
        );
      }

      const data: Prisma.HoldingUpdateInput = {
        ...(input.investmentTypeId === undefined
          ? {}
          : {
              investmentType: input.investmentTypeId
                ? { connect: { id: input.investmentTypeId } }
                : { disconnect: true },
            }),
        ...(input.name === undefined ? {} : { name: input.name }),
        ...(input.note === undefined ? {} : { note: input.note }),
        ...(isRateKind(row.kind) ? certificateChanges(row, input) : {}),
        ...(input.platform === undefined ? {} : { platform: input.platform }),
        ...(await yieldChanges(tx, userId, row, input)),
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
      const recordedAt = new Date();
      const updated = await tx.holding.update({
        where: { id },
        data: {
          quantity: row.quantity + quantity,
          costBasis: (row.costBasis ?? 0n) + amount,
          updatedAt: recordedAt,
        },
      });
      presentHolding(updated, market, 0n);
      await tx.holdingTrade.create({
        data: {
          holdingId: id,
          accountId: input.accountId,
          type: 'BUY',
          quantity,
          amount,
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : recordedAt,
          createdAt: recordedAt,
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
      const costSold = costOfSale({ quantity: row.quantity, cost }, quantity);
      const remaining = row.quantity - quantity;
      await linkedAccount(tx, userId, input.accountId, proceeds);
      const recordedAt = new Date();
      const updated = await tx.holding.update({
        where: { id },
        data: {
          quantity: remaining,
          costBasis: cost - costSold,
          closedAt: remaining === 0n ? recordedAt : null,
          updatedAt: recordedAt,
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
          occurredAt: input.occurredAt ? new Date(input.occurredAt) : recordedAt,
          createdAt: recordedAt,
        },
      });
    });
    return detail(userId, id);
  }

  const corrections = createTradeCorrections({
    db,
    subscriptions,
    owned,
    linkedAccount,
    quantityFor,
    assertSupportedCost,
  });

  async function updateTrade(
    userId: string,
    id: string,
    tradeId: string,
    input: z.output<typeof updateTradeBody>,
  ) {
    assertNotFuture(input.occurredAt, 'occurredAt');
    await corrections.update(userId, id, tradeId, input);
    return detail(userId, id);
  }

  async function removeTrade(userId: string, id: string, tradeId: string) {
    await corrections.remove(userId, id, tradeId);
    return detail(userId, id);
  }

  async function confirmYieldValue(
    tx: Prisma.TransactionClient,
    row: Holding,
    manualValue: number | undefined,
    correction: boolean,
  ) {
    if (row.kind === 'FUND' && correction && manualValue === undefined) {
      invalid(
        'manualValue',
        'REQUIRED',
        'Confirm the current fund value when correcting a distribution',
      );
    }
    if (manualValue === undefined) return;
    if (row.kind !== 'FUND')
      invalid(
        'manualValue',
        'NOT_ALLOWED',
        'Only funds accept an updated value with a distribution',
      );
    await tx.holding.update({
      where: { id: row.id },
      data: { manualValue: BigInt(manualValue), valueUpdatedAt: new Date() },
    });
  }

  async function recordYield(
    userId: string,
    id: string,
    input: z.output<typeof recordYieldBody>,
    yieldId?: string,
  ) {
    assertNotFuture(input.occurredAt, 'occurredAt');
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      const row = await owned(userId, id, tx);
      const previous = yieldId
        ? await tx.holdingYield.findFirst({ where: { id: yieldId, holdingId: id } })
        : null;
      if (yieldId && !previous) throw new AppError('NOT_FOUND', 'Distribution not found');
      if (
        !previous &&
        row.closedAt &&
        !(
          isRateKind(row.kind) &&
          (await tx.certificateRedemption.findUnique({ where: { holdingId: id } }))
        )
      ) {
        throw new AppError('CONFLICT', 'This holding is closed');
      }
      if (!['FUND', 'CERTIFICATE', 'STOCK', 'YIELD_PRODUCT'].includes(row.kind)) {
        invalid(
          'holding',
          'NOT_ALLOWED',
          'Only funds, stocks, certificates and yield products support distributions',
        );
      }
      const occurredAt = input.occurredAt
        ? new Date(input.occurredAt)
        : (previous?.occurredAt ?? new Date());
      if (occurredAt < (row.startDate ?? row.createdAt))
        invalid('occurredAt', 'BEFORE_START', 'Distribution predates the investment');
      const amount = BigInt(input.amount);
      const accountId = input.disposition === 'CASH' ? input.accountId : undefined;
      if (input.disposition === 'REINVESTED' && row.kind !== 'FUND') {
        invalid(
          'disposition',
          'NOT_ALLOWED',
          'Reinvested distributions are supported for manually valued funds',
        );
      }
      if (previous?.accountId) await lockRow(tx, 'Account', previous.accountId);
      await linkedAccount(
        tx,
        userId,
        accountId,
        amount,
        !!previous && previous.accountId === accountId,
      );
      const total = await tx.holdingYield.aggregate({
        where: {
          holdingId: id,
          disposition: input.disposition,
          ...(previous ? { id: { not: previous.id } } : {}),
        },
        _sum: { amount: true },
      });
      assertSupportedCost((total._sum.amount ?? 0n) + amount);
      await confirmYieldValue(tx, row, input.manualValue, !!previous);
      const data = {
        holdingId: id,
        accountId: accountId ?? null,
        amount,
        disposition: input.disposition,
        occurredAt,
      };
      if (previous) await tx.holdingYield.update({ where: { id: previous.id }, data });
      else await tx.holdingYield.create({ data });
    });
    return detail(userId, id);
  }

  async function voidYield(
    userId: string,
    id: string,
    yieldId: string,
    input: z.output<typeof voidYieldBody>,
  ) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      const row = await owned(userId, id, tx);
      const previous = await tx.holdingYield.findFirst({ where: { id: yieldId, holdingId: id } });
      if (!previous) throw new AppError('NOT_FOUND', 'Distribution not found');
      if (previous.accountId) await lockRow(tx, 'Account', previous.accountId);
      await confirmYieldValue(tx, row, input.manualValue, true);
      if (previous.scheduledFor) {
        await tx.holdingYield.update({
          where: { id: yieldId },
          data: { amount: 0n, accountId: null },
        });
      } else {
        await tx.holdingYield.delete({ where: { id: yieldId } });
      }
    });
    return detail(userId, id);
  }

  async function redeem(userId: string, id: string, input: z.output<typeof redeemCertificateBody>) {
    assertNotFuture(input.occurredAt, 'occurredAt');
    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      const row = await owned(userId, id, tx);
      const terms = yieldTermsOf(row);
      if (!terms || row.principal === null || !row.startDate)
        invalid('holding', 'NOT_ALLOWED', 'Only certificates and yield products can be redeemed');
      if (row.closedAt) throw new AppError('CONFLICT', 'This certificate is already closed');
      if (occurredAt < row.startDate)
        invalid('occurredAt', 'BEFORE_START', 'Redemption predates the certificate');
      const amount = BigInt(input.amount);
      const compounded = row.yieldHandling === 'COMPOUND';
      if (amount > (compounded ? compoundedValue(terms, occurredAt) : row.principal))
        invalid(
          'amount',
          compounded ? 'EXCEEDS_VALUE' : 'EXCEEDS_PRINCIPAL',
          compounded
            ? 'This is more than the certificate is worth including its interest'
            : 'Record interest separately from returned principal',
        );
      await linkedAccount(tx, userId, input.accountId, amount);
      await tx.certificateRedemption.create({
        data: { holdingId: id, accountId: input.accountId, amount, occurredAt },
      });
      await tx.holding.update({ where: { id }, data: { closedAt: occurredAt } });
    });
    return detail(userId, id);
  }

  /** Takes back a redemption: its money leaves the account and the certificate is open again. */
  async function undoRedemption(userId: string, id: string) {
    await db.$transaction(async (tx) => {
      await lockRow(tx, 'User', userId);
      await lockRow(tx, 'Holding', id);
      await owned(userId, id, tx);
      const redemption = await tx.certificateRedemption.findUnique({ where: { holdingId: id } });
      if (!redemption) throw new AppError('NOT_FOUND', 'This certificate has not been redeemed');
      await subscriptions.assertWithinQuota(
        userId,
        'holdings',
        await tx.holding.count({ where: { userId, closedAt: null } }),
        tx,
      );
      if (redemption.accountId) await lockRow(tx, 'Account', redemption.accountId);
      await tx.certificateRedemption.delete({ where: { holdingId: id } });
      await tx.holding.update({ where: { id }, data: { closedAt: null } });
    });
    return detail(userId, id);
  }

  return {
    list,
    detail,
    create,
    update,
    remove,
    buy,
    sell,
    updateTrade,
    removeTrade,
    recordYield,
    voidYield,
    redeem,
    undoRedemption,
    openHoldings,
    presentAll,
    settleDuePayouts,
    investmentTypes,
    createInvestmentType,
    updateInvestmentType,
  };
}

export type HoldingService = ReturnType<typeof createHoldingService>;
