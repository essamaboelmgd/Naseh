import type { Holding } from '../../generated/prisma/client.js';
import { divRound, ratioBp } from '../../lib/money.js';
import type { Market, PricePoint } from '../prices/market.js';
import { summarizeCertificate, type CertificateSummary } from './certificates.js';
import { POUND_KARAT } from './gold.js';
import { QUANTITY_SCALE, type QuantityUnit } from './quantity.js';

export type ValueSource = 'PRICE' | 'COST' | 'MANUAL' | 'CERTIFICATE';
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

const timesQuantity = (quantity: bigint, price: bigint) =>
  divRound(quantity * price, QUANTITY_SCALE);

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
});

function valueCertificate(row: Holding, now: Date): Valuation {
  const summary = summarizeCertificate(
    {
      principal: row.principal ?? 0n,
      annualRateBp: row.annualRateBp ?? 0,
      startDate: row.startDate ?? now,
      endDate: row.endDate ?? now,
      payoutFrequency: row.payoutFrequency ?? 'AT_MATURITY',
    },
    now,
  );
  return {
    ...empty('NONE'),
    value: row.principal ?? 0n,
    source: 'CERTIFICATE',
    profit: null,
    certificate: summary,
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
  const value = timesQuantity(quantity, point.price);
  return {
    ...empty(unit),
    value,
    source: 'PRICE',
    unitPrice: point.price,
    asOf: point.asOf,
    priceStatus: point.stale ? 'STALE' : 'FRESH',
    profit: row.costBasis === null ? null : value - row.costBasis,
    dayChangeAmount: point.dayChange ? timesQuantity(quantity, point.dayChange.amount) : null,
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
