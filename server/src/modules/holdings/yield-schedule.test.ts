import { describe, expect, it } from 'vitest';
import { parseDateKey } from '../../lib/period.js';
import { compoundedValue, yieldPeriods, type YieldTerms } from './yield-schedule.js';

const on = (key: string) => parseDateKey(key);

const certificate = (overrides: Partial<YieldTerms> = {}): YieldTerms => ({
  principal: 100_000n,
  annualRateBp: 1000,
  startDate: on('2026-01-01'),
  endDate: on('2027-01-01'),
  frequency: 'ANNUAL',
  ...overrides,
});

describe('payout mode', () => {
  it('pays 100.00 on a 1000.00 certificate at 10% a year, once, at maturity', () => {
    const periods = yieldPeriods(certificate(), 'PAYOUT', on('2027-06-01'));
    expect(periods).toEqual([
      { date: on('2027-01-01'), interest: 10_000n, balanceAfter: 100_000n },
    ]);
  });

  it('pays the same nominal amount for every full month', () => {
    const periods = yieldPeriods(certificate({ frequency: 'MONTHLY' }), 'PAYOUT', on('2027-02-01'));
    expect(periods).toHaveLength(12);
    expect(periods[0]?.interest).toBe(833n);
    expect(periods.reduce((sum, period) => sum + period.interest, 0n)).toBe(9_996n);
    expect(periods.every((period) => period.balanceAfter === 100_000n)).toBe(true);
  });

  it('only returns periods that have fallen due', () => {
    const periods = yieldPeriods(certificate({ frequency: 'MONTHLY' }), 'PAYOUT', on('2026-03-15'));
    expect(periods.map((period) => period.date)).toEqual([on('2026-02-01'), on('2026-03-01')]);
  });

  it('pays a short final period by actual days', () => {
    const periods = yieldPeriods(
      certificate({ frequency: 'QUARTERLY', endDate: on('2026-05-01') }),
      'PAYOUT',
      on('2026-06-01'),
    );
    expect(periods.map((period) => period.date)).toEqual([on('2026-04-01'), on('2026-05-01')]);
    expect(periods[0]?.interest).toBe(2_500n);
    expect(periods[1]?.interest).toBe(822n);
  });
});

describe('compound mode', () => {
  it('adds each period interest to the balance so the next period earns on it', () => {
    const periods = yieldPeriods(
      certificate({ frequency: 'QUARTERLY' }),
      'COMPOUND',
      on('2027-01-01'),
    );
    expect(periods.map((period) => period.interest)).toEqual([2_500n, 2_563n, 2_627n, 2_692n]);
    expect(periods.at(-1)?.balanceAfter).toBe(110_382n);
  });

  it('values the balance plus the days accrued since the last compounding date', () => {
    const terms = certificate({ frequency: 'QUARTERLY' });
    expect(compoundedValue(terms, on('2026-01-01'))).toBe(100_000n);
    expect(compoundedValue(terms, on('2026-04-01'))).toBe(102_500n);
    expect(compoundedValue(terms, on('2026-05-01'))).toBe(102_500n + 842n);
  });

  it('stops earning at maturity', () => {
    const terms = certificate({ frequency: 'QUARTERLY' });
    expect(compoundedValue(terms, on('2030-01-01'))).toBe(110_382n);
  });

  it('compounds a daily product with no end date', () => {
    const terms: YieldTerms = {
      principal: 1_000_000n,
      annualRateBp: 3650,
      startDate: on('2026-01-01'),
      endDate: null,
      frequency: 'DAILY',
    };
    const periods = yieldPeriods(terms, 'COMPOUND', on('2026-01-03'));
    expect(periods.map((period) => period.interest)).toEqual([1_000n, 1_001n]);
    expect(compoundedValue(terms, on('2026-01-03'))).toBe(1_002_001n);
  });

  it('compounds a monthly product with no end date', () => {
    const terms: YieldTerms = {
      principal: 120_000n,
      annualRateBp: 1200,
      startDate: on('2026-01-15'),
      endDate: null,
      frequency: 'MONTHLY',
    };
    const periods = yieldPeriods(terms, 'COMPOUND', on('2026-03-20'));
    expect(periods.map((period) => period.date)).toEqual([on('2026-02-15'), on('2026-03-15')]);
    expect(periods.map((period) => period.interest)).toEqual([1_200n, 1_212n]);
  });
});
