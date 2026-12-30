import { describe, expect, it } from 'vitest';
import type { NetWorthAllocation } from '@/lib/api/client';
import { donutSlices } from './allocation';

const item = (assetClass: NetWorthAllocation['class'], shareBp: number): NetWorthAllocation => ({
  class: assetClass,
  total: shareBp * 100,
  shareBp,
  count: 1,
  grams: null,
});

describe('donutSlices', () => {
  it('merges stocks and crypto into one slice and keeps the largest first', () => {
    const slices = donutSlices([
      item('GOLD', 6700),
      item('CERTIFICATE', 2000),
      item('CASH_BANK', 800),
      item('STOCK', 300),
      item('CRYPTO', 200),
    ]);
    expect(slices.map((slice) => [slice.key, slice.shareBp])).toEqual([
      ['GOLD', 6700],
      ['CERTIFICATE', 2000],
      ['CASH_BANK', 800],
      ['MARKET', 500],
    ]);
  });

  it('leaves classes that are not merged as they are', () => {
    expect(donutSlices([item('CRYPTO', 10000)])).toEqual([
      expect.objectContaining({ key: 'MARKET', label: 'كريبتو', shareBp: 10000 }),
    ]);
    expect(donutSlices([])).toEqual([]);
  });
});
