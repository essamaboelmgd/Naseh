import { describe, expect, it } from 'vitest';
import type { Dashboard } from '@/lib/api/client';
import { slicesOf } from './spend-slices';

describe('spending donut shares', () => {
  it('uses the shown category totals even when refunds lower net spending', () => {
    const dashboard = {
      spending: { total: 7100 },
      topCategories: [
        { category: { id: 'a', key: null, name: 'A' }, total: 6900, share: 69 },
        { category: { id: 'b', key: null, name: 'B' }, total: 2600, share: 26 },
        { category: { id: 'c', key: null, name: 'C' }, total: 2000, share: 20 },
        { category: { id: 'd', key: null, name: 'D' }, total: 1400, share: 14 },
        { category: { id: 'e', key: null, name: 'E' }, total: 1100, share: 11 },
      ],
    } as Dashboard;
    const slices = slicesOf(dashboard);
    expect(slices.map((slice) => slice.percent)).toEqual([49, 19, 14, 10, 8]);
    expect(slices.at(-1)?.name).toBe('باقي الفئات');
    expect(slices.reduce((sum, slice) => sum + slice.percent, 0)).toBe(100);
  });
});
