import { ratioBp, toNumber } from '../../lib/money.js';
import { KARATS, POUND_GRAMS } from '../holdings/gold.js';
import type { HoldingService, PresentedHolding } from '../holdings/holdings.service.js';
import { formatQuantity, parseQuantity } from '../holdings/quantity.js';
import type { AlertService } from '../prices/alerts.service.js';
import { presentChangeOf, type PriceBook } from '../prices/prices.service.js';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const scaledQuantity = (holding: PresentedHolding) =>
  parseQuantity(holding.quantity ?? '', 8) ?? 0n;

const totalScaled = (holdings: PresentedHolding[]) =>
  holdings.reduce((total, holding) => total + scaledQuantity(holding), 0n);

interface Dependencies {
  prices: PriceBook;
  holdings: HoldingService;
  alerts: AlertService;
}

export function createGoldService({ prices, holdings, alerts }: Dependencies) {
  async function overview(userId: string) {
    const market = await prices.market();
    const [open, alertList] = await Promise.all([
      holdings.openHoldings(userId, market),
      alerts.list(userId),
    ]);
    const gold = open.filter((holding) => holding.kind === 'GOLD');
    const grams = gold.filter((holding) => holding.goldForm !== 'POUND');
    const pounds = gold.filter((holding) => holding.goldForm === 'POUND');
    const base = market.gold(24);

    const value = sum(gold.map((holding) => holding.value));
    const cost = sum(gold.map((holding) => holding.costBasis ?? 0));
    const profit = value - cost;
    const goldPoints = [...KARATS.map((karat) => market.gold(karat)), market.goldPound()];

    return {
      hasPrice: base !== null,
      asOf: base?.asOf.toISOString() ?? null,
      stale: goldPoints.some((point) => point?.stale ?? false),
      value,
      cost,
      profit,
      profitBp: ratioBp(BigInt(profit), BigInt(cost)),
      totalGrams: formatQuantity(totalScaled(grams) + totalScaled(pounds) * POUND_GRAMS),
      weekChangeBp: base?.weekChange?.bp ?? null,
      dayChangeAmount: sum(gold.map((holding) => holding.dayChangeAmount ?? 0)),
      karats: KARATS.map((karat) => {
        const point = market.gold(karat);
        const mine = grams.filter((holding) => holding.karat === karat);
        return {
          karat,
          pricePerGram: point ? toNumber(point.price) : null,
          dayChange: presentChangeOf(point?.dayChange ?? null),
          weekChange: presentChangeOf(point?.weekChange ?? null),
          grams: formatQuantity(totalScaled(mine)),
          value: sum(mine.map((holding) => holding.value)),
        };
      }),
      pound: {
        pricePerPound: market.goldPound() ? toNumber(market.goldPound()?.price) : null,
        dayChange: presentChangeOf(market.goldPound()?.dayChange ?? null),
        pieces: formatQuantity(totalScaled(pounds)),
        value: sum(pounds.map((holding) => holding.value)),
      },
      holdings: gold,
      alerts: alertList.alerts.filter((alert) => alert.kind === 'GOLD'),
    };
  }

  return { overview };
}

export type GoldService = ReturnType<typeof createGoldService>;
