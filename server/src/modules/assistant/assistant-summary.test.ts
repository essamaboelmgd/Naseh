import { describe, expect, it } from 'vitest';
import { providerSummary } from './assistant-summary.js';

type Overview = Parameters<typeof providerSummary>[0];

const overview = {
  currency: 'EGP',
  period: { start: '2026-11-30T22:00:00.000Z', end: '2026-12-31T22:00:00.000Z', salaryDay: 1 },
  income: { total: 1_200_000, previous: 0, changePercent: null },
  spending: { total: 35_000, previous: 50_000, changePercent: -30 },
  net: { total: 1_165_000, previous: -50_000 },
  safeToSpend: { availableToday: 98_333, dailyAllowance: 133_333, status: 'OK' },
  topCategories: [{ category: { name: 'مواصلات' }, total: 35_000, share: 100 }],
} as unknown as Overview;

describe('providerSummary', () => {
  it('gives the model pounds, inclusive local dates and plain-language status', () => {
    expect(providerSummary(overview)).toEqual({
      currency: 'EGP',
      from: '2026-12-01',
      to: '2026-12-31',
      income: 12_000,
      spending: 350,
      net: 11_650,
      previousSpending: 500,
      availableToday: 983,
      dailyAllowance: 1_333,
      safeToSpend: 'within the daily allowance',
      topCategories: [{ name: 'مواصلات', spent: 350, sharePercent: 100 }],
    });
  });
});
