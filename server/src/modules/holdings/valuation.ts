import type { Holding } from '../../generated/prisma/client.js';
import { divRound, ratioBp } from '../../lib/money.js';
import { MILLI, type Market, type PricePoint } from '../prices/market.js';
import { interestForDays, summarizeCertificate, type CertificateSummary } from './certificates.js';
import { POUND_KARAT } from './gold.js';
import { QUANTITY_SCALE, type QuantityUnit } from './quantity.js';
import { addLocalDays, daysBetween, startOfToday } from '../../lib/period.js';
import { compoundedValue, yieldPeriods, type YieldTerms } from './yield-schedule.js';

export type ValueSource = 'PRICE' | 'COST' | 'MANUAL' | 'CERTIFICATE' | 'RATE';
export type PriceStatus = 'FRESH' | 'STALE' | 'MISSING' | 'MISSING_PROVIDER' | 'NOT_APPLICABLE';

export interface Valuation {
  unit: QuantityUnit | 'NONE';
  value: bigint;
  source: ValueSource;
  unitPrice: bigint | null;
  asOf: Date | null;
  priceStatus: PriceStatus;
  profit: bigint | null;
  dayChangeAmount: bigint | null;
  dayChangeBp: number | null;
  weekChangeBp: number | null;
  certificate: CertificateSummary | null;
  yieldProduct: YieldProductSummary | null;
}

export interface YieldProductSummary {
  accrued: bigint;
  nextPeriodDate: Date | null;
  nextPeriodInterest: bigint | null;
}

export const unitOf = (row: Pick<Holding, 'kind' | 'goldForm'>): Valuation['unit'] => {
  if (row.kind === 'GOLD') return row.goldForm === 'POUND' ? 'POUND' : 'GRAM';
  if (row.kind === 'STOCK') return 'SHARE';
  if (row.kind === 'CRYPTO') return 'COIN';
  return 'NONE';
};

export const karatOf = (row: Pick<Holding, 'goldForm' | 'karat'>) =>
  row.goldForm === 'POUND' ? POUND_KARAT : (row.karat ?? POUND_KARAT);

function marketPoint(row: Holding, market: Market): PricePoint | null {
  if (row.kind === 'GOLD') {
    return row.goldForm === 'POUND' ? market.goldPound() : market.gold(karatOf(row));
  }
  if ((row.kind === 'STOCK' || row.kind === 'CRYPTO') && row.symbol) {
    return market.point(row.kind, row.symbol);
  }
  return null;
}

const timesQuantity = (quantity: bigint, milliPrice: bigint) =>
  divRound(quantity * milliPrice, QUANTITY_SCALE * MILLI);

const empty = (unit: Valuation['unit']): Valuation => ({
  unit,
  value: 0n,
  source: 'COST',
  unitPrice: null,
  asOf: null,
  priceStatus: 'NOT_APPLICABLE',
  profit: null,
  dayChangeAmount: null,
  dayChangeBp: null,
  weekChangeBp: null,
  certificate: null,
  yieldProduct: null,
});

/** The interest terms of a certificate or yield product; null for anything else. */
export function yieldTermsOf(row: Holding): YieldTerms | null {
  if ((row.kind !== 'CERTIFICATE' && row.kind !== 'YIELD_PRODUCT') || !row.startDate) return null;
  return {
    principal: row.principal ?? 0n,
    annualRateBp: row.annualRateBp ?? 0,
    startDate: row.startDate,
    endDate: row.endDate,
    frequency: row.payoutFrequency ?? 'AT_MATURITY',
  };
}

function valueCertificate(row: Holding, now: Date): Valuation {
  const terms = yieldTermsOf(row);
  const principal = row.principal ?? 0n;
  const summary = summarizeCertificate(
    {
      principal,
      annualRateBp: row.annualRateBp ?? 0,
      startDate: row.startDate ?? now,
      endDate: row.endDate ?? now,
      payoutFrequency: row.payoutFrequency ?? 'AT_MATURITY',
    },
    now,
  );
  if (row.yieldHandling !== 'COMPOUND' || !terms) {
    return { ...empty('NONE'), value: principal, source: 'CERTIFICATE', certificate: summary };
  }
  const value = compoundedValue(terms, now);
  const matured = yieldPeriods(terms, 'COMPOUND', terms.endDate ?? now).at(-1);
  return {
    ...empty('NONE'),
    value,
    source: 'CERTIFICATE',
    profit: value - principal,
    certificate: {
      ...summary,
      accrued: value - principal,
      paid: 0n,
      unpaid: value - principal,
      totalInterest: (matured?.balanceAfter ?? principal) - principal,
      payoutAmount: null,
      monthlyIncome: null,
    },
  };
}

function valueYieldProduct(row: Holding, now: Date): Valuation {
  const terms = yieldTermsOf(row);
  const principal = row.principal ?? 0n;
  if (!terms) return empty('NONE');
  const compounding = row.yieldHandling !== 'PAYOUT';
  const value = compounding ? compoundedValue(terms, now) : principal;
  const today = startOfToday(now);
  const horizon = addLocalDays(today, terms.frequency === 'DAILY' ? 1 : 32);
  const mode = compounding ? 'COMPOUND' : 'PAYOUT';
  const next = yieldPeriods(terms, mode, horizon).find((period) => period.date > today);
  const last = yieldPeriods(terms, mode, today).at(-1);
  const sinceLast = compounding
    ? value - principal
    : interestForDays(
        principal,
        terms.annualRateBp,
        daysBetween(last?.date ?? terms.startDate, today),
      );
  return {
    ...empty('NONE'),
    value,
    source: 'RATE',
    profit: compounding ? value - principal : null,
    yieldProduct: {
      accrued: sinceLast < 0n ? 0n : sinceLast,
      nextPeriodDate: next?.date ?? null,
      nextPeriodInterest: next?.interest ?? null,
    },
  };
}

function valueQuantity(row: Holding, market: Market, unit: Valuation['unit']): Valuation {
  const quantity = row.quantity ?? 0n;
  const point = marketPoint(row, market);
  if (!point) {
    return {
      ...empty(unit),
      value: row.costBasis ?? 0n,
      priceStatus: 'MISSING',
    };
  }
  const value = timesQuantity(quantity, point.milliPrice);
  return {
    ...empty(unit),
    value,
    source: 'PRICE',
    unitPrice: point.price,
    asOf: point.asOf,
    priceStatus: point.stale ? 'STALE' : 'FRESH',
    profit: row.costBasis === null ? null : value - row.costBasis,
    dayChangeAmount: point.dayChange ? timesQuantity(quantity, point.dayChange.milliAmount) : null,
    dayChangeBp: point.dayChange?.bp ?? null,
    weekChangeBp: point.weekChange?.bp ?? null,
  };
}

/** What a holding is worth now, and how far that is from what it cost. */
export function valueHolding(row: Holding, market: Market): Valuation {
  const unit = unitOf(row);
  if (row.kind === 'CERTIFICATE') {
    const valuation = valueCertificate(row, row.closedAt ?? market.now);
    return row.closedAt ? { ...empty(unit), certificate: valuation.certificate } : valuation;
  }
  if (row.closedAt) return empty(unit);
  if (row.kind === 'YIELD_PRODUCT') return valueYieldProduct(row, market.now);
  if (row.kind === 'REAL_ESTATE' || row.kind === 'OTHER' || row.kind === 'FUND') {
    const value = row.manualValue ?? 0n;
    return {
      ...empty(unit),
      value,
      source: 'MANUAL',
      priceStatus: row.kind === 'FUND' ? 'MISSING_PROVIDER' : 'NOT_APPLICABLE',
      asOf: row.valueUpdatedAt,
      profit: row.costBasis === null ? null : value - row.costBasis,
    };
  }
  return valueQuantity(row, market, unit);
}

export const profitBpOf = (profit: bigint | null, cost: bigint | null) =>
  profit === null || cost === null ? null : ratioBp(profit, cost);
