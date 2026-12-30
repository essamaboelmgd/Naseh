import { describe, expect, it } from 'vitest';
import type { GoldOverview, NetWorthAllocation } from '@/lib/api/client';
import { buildAssetRows } from './asset-rows';

const allocation: NetWorthAllocation[] = [
  { class: 'GOLD', total: 10000, shareBp: 10000, count: 1, grams: '10' },
];

describe('gold net worth row', () => {
  it('does not call gram holdings gold pounds when no karat data is available', () => {
    const row = buildAssetRows(allocation, undefined, undefined, 'en')[0];
    expect(row?.subtitle).toBe('');
  });

  it('shows the karat for gram holdings', () => {
    const gold = { karats: [{ karat: 21, grams: '10', pricePerGram: null }] } as GoldOverview;
    expect(buildAssetRows(allocation, undefined, gold, 'en')[0]?.subtitle).toBe('Karat 21');
  });
});
