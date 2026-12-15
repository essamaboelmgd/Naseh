import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/lib/api/client';
import { groupByDay } from './group-by-day';

const at = (id: string, occurredAt: string) => ({ id, occurredAt }) as Transaction;

describe('groupByDay', () => {
  it('groups by the Cairo day the API totals use, keeping the newest-first order', () => {
    const groups = groupByDay([
      at('a', '2026-12-14T22:30:00.000Z'),
      at('b', '2026-12-14T12:00:00.000Z'),
      at('c', '2026-12-14T08:00:00.000Z'),
      at('d', '2026-12-13T09:00:00.000Z'),
    ]);
    expect(groups.map((group) => group.key)).toEqual(['2026-12-15', '2026-12-14', '2026-12-13']);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['b', 'c']);
  });
});
