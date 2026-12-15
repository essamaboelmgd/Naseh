import { describe, expect, it } from 'vitest';
import { parseDateKey } from '../../lib/period.js';
import {
  interestForDays,
  payoutDates,
  summarizeCertificate,
  type CertificateTerms,
} from './certificates.js';

const terms = (overrides: Partial<CertificateTerms> = {}): CertificateTerms => ({
  principal: 5_000_000n,
  annualRateBp: 2700,
  startDate: parseDateKey('2026-03-15'),
  endDate: parseDateKey('2027-03-15'),
  payoutFrequency: 'MONTHLY',
  ...overrides,
});

const on = (key: string) => parseDateKey(key);

describe('interestForDays', () => {
  it('uses actual days over a 365-day year and rounds to the piastre', () => {
    expect(interestForDays(5_000_000n, 2700, 365)).toBe(1_350_000n);
    expect(interestForDays(5_000_000n, 2700, 31)).toBe(114_658n);
    expect(interestForDays(5_000_000n, 2700, 0)).toBe(0n);
  });

  it('rounds half up', () => {
    expect(interestForDays(1000n, 5000, 1)).toBe(1n);
    expect(interestForDays(100n, 1000, 18)).toBe(0n);
    expect(interestForDays(100n, 1000, 19)).toBe(1n);
  });
});

describe('payoutDates', () => {
  it('pays monthly on the start day and ends at maturity', () => {
    const dates = payoutDates(terms());
    expect(dates).toHaveLength(12);
    expect(dates[0]).toEqual(on('2026-04-15'));
    expect(dates.at(-1)).toEqual(on('2027-03-15'));
  });

  it('keeps the 31st after a short month', () => {
    const dates = payoutDates(terms({ startDate: on('2026-01-31'), endDate: on('2026-05-31') }));
    expect(dates).toEqual([on('2026-02-28'), on('2026-03-31'), on('2026-04-30'), on('2026-05-31')]);
  });

  it('pays only at maturity when asked to', () => {
    expect(payoutDates(terms({ payoutFrequency: 'AT_MATURITY' }))).toEqual([on('2027-03-15')]);
  });

  it('ends with a shorter last period when the term is not a whole number of periods', () => {
    const dates = payoutDates(terms({ payoutFrequency: 'QUARTERLY', endDate: on('2026-12-01') }));
    expect(dates).toEqual([on('2026-06-15'), on('2026-09-15'), on('2026-12-01')]);
  });
});

describe('summarizeCertificate', () => {
  it('shows the advertised monthly return and what has accrued since the last payout', () => {
    const summary = summarizeCertificate(terms(), on('2026-05-01'));
    expect(summary.status).toBe('ACTIVE');
    expect(summary.payoutAmount).toBe(112_500n);
    expect(summary.monthlyIncome).toBe(112_500n);
    expect(summary.elapsedDays).toBe(47);
    expect(summary.accrued).toBe(interestForDays(5_000_000n, 2700, 47));
    expect(summary.paid).toBe(interestForDays(5_000_000n, 2700, 31));
    expect(summary.unpaid).toBe(summary.accrued - summary.paid);
    expect(summary.lastPayoutDate).toEqual(on('2026-04-15'));
    expect(summary.nextPayoutDate).toEqual(on('2026-05-15'));
    expect(summary.daysToMaturity).toBe(318);
  });

  it('accrues nothing before the start date', () => {
    const summary = summarizeCertificate(terms(), on('2026-03-01'));
    expect(summary.status).toBe('PENDING');
    expect(summary.accrued).toBe(0n);
    expect(summary.unpaid).toBe(0n);
    expect(summary.nextPayoutDate).toEqual(on('2026-04-15'));
  });

  it('accrues nothing on the start day itself', () => {
    const summary = summarizeCertificate(terms(), on('2026-03-15'));
    expect(summary.status).toBe('ACTIVE');
    expect(summary.accrued).toBe(0n);
  });

  it('stops accruing at maturity and has nothing unpaid left', () => {
    const summary = summarizeCertificate(terms(), on('2027-09-01'));
    expect(summary.status).toBe('MATURED');
    expect(summary.accrued).toBe(1_350_000n);
    expect(summary.paid).toBe(1_350_000n);
    expect(summary.unpaid).toBe(0n);
    expect(summary.nextPayoutDate).toBeNull();
    expect(summary.daysToMaturity).toBe(0);
  });

  it('holds everything back until maturity when interest is paid at the end', () => {
    const terms_ = terms({ payoutFrequency: 'AT_MATURITY' });
    const summary = summarizeCertificate(terms_, on('2026-09-15'));
    expect(summary.paid).toBe(0n);
    expect(summary.unpaid).toBe(summary.accrued);
    expect(summary.payoutAmount).toBeNull();
    expect(summary.monthlyIncome).toBeNull();
    expect(summary.nextPayoutDate).toEqual(on('2027-03-15'));
  });

  it('counts the leap day in a 366-day term', () => {
    const summary = summarizeCertificate(
      terms({ startDate: on('2027-12-01'), endDate: on('2028-12-01') }),
      on('2029-01-01'),
    );
    expect(summary.termDays).toBe(366);
    expect(summary.totalInterest).toBe(interestForDays(5_000_000n, 2700, 366));
  });

  it('handles a one-day certificate', () => {
    const summary = summarizeCertificate(
      terms({ startDate: on('2026-06-01'), endDate: on('2026-06-02') }),
      on('2026-06-01'),
    );
    expect(summary.termDays).toBe(1);
    expect(summary.totalInterest).toBe(interestForDays(5_000_000n, 2700, 1));
    expect(summary.daysToMaturity).toBe(1);
  });
});
