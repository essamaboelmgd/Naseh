import type { NetWorthAllocation } from '@/lib/api/client';
import { CLASS_LABEL } from '@/features/holdings/holding-labels';

export interface DonutSlice {
  key: string;
  label: string;
  /** A CSS colour, from the Figma donut. */
  color: string;
  shareBp: number;
}

const GOLD_COLOR = '#F2B632';

const COLORS: Record<NetWorthAllocation['class'], string> = {
  GOLD: GOLD_COLOR,
  CERTIFICATE: 'var(--color-info-500)',
  FUND: 'var(--color-violet-500)',
  CASH_BANK: 'var(--color-brand-500)',
  STOCK: 'var(--color-violet-600)',
  CRYPTO: 'var(--color-violet-600)',
  REAL_ESTATE: 'var(--color-teal-500)',
  OTHER: 'var(--color-ink-400)',
  RECEIVABLE: 'var(--color-orange-500)',
};

/** The legend and bar colour of one asset class. */
export const classColor = (assetClass: NetWorthAllocation['class']) => COLORS[assetClass];

/**
 * The slices of the net worth donut. Stocks and crypto share one slice, as the design
 * draws them: adding the two basis-point shares is the only arithmetic the client does.
 */
export function donutSlices(allocation: readonly NetWorthAllocation[]): DonutSlice[] {
  const slices: DonutSlice[] = [];
  const market = allocation.filter((item) => item.class === 'STOCK' || item.class === 'CRYPTO');
  for (const item of allocation) {
    if (market.includes(item)) continue;
    slices.push({
      key: item.class,
      label: CLASS_LABEL[item.class],
      color: COLORS[item.class],
      shareBp: item.shareBp,
    });
  }
  if (market.length > 0) {
    slices.push({
      key: 'MARKET',
      label: market.length === 1 && market[0] ? CLASS_LABEL[market[0].class] : 'أسهم وكريبتو',
      color: COLORS.STOCK,
      shareBp: market.reduce((sum, item) => sum + item.shareBp, 0),
    });
  }
  return slices.sort((a, b) => b.shareBp - a.shareBp);
}
