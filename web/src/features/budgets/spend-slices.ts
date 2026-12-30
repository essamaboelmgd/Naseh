import { categoryName } from '@/features/finance/labels';
import type { Dashboard } from '@/lib/api/client';

const NAMED_SLICES = 4;

export interface Slice {
  key: string;
  name: string;
  total: number;
  percent: number;
  categoryKey?: string | null;
}

/** The biggest categories by name, everything else together as «الباقي». */
export function slicesOf(dashboard: Dashboard): Slice[] {
  const named = dashboard.topCategories.slice(0, NAMED_SLICES).map(({ category, total }) => ({
    key: category.id,
    name: categoryName(category),
    categoryKey: category.key,
    total,
    percent: 0,
  }));
  const listedTotal = dashboard.topCategories.reduce((sum, category) => sum + category.total, 0);
  const rest = Math.max(0, listedTotal - named.reduce((sum, slice) => sum + slice.total, 0));
  const slices =
    rest > 0 ? [...named, { key: 'rest', name: 'باقي الفئات', total: rest, percent: 0 }] : named;
  if (listedTotal <= 0) return [];
  const raw = slices.map((slice) => (slice.total / listedTotal) * 100);
  const floors = raw.map(Math.floor);
  let remaining = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, remainder: value - (floors[index] ?? 0) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const entry of order) {
    if (remaining-- <= 0) break;
    floors[entry.index] = (floors[entry.index] ?? 0) + 1;
  }
  return slices.map((slice, index) => ({ ...slice, percent: floors[index] ?? 0 }));
}
