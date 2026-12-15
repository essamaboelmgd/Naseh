import { describe, expect, it } from 'vitest';
import { parseDateKey } from '../../lib/period.js';
import { goalProgress } from './progress.js';

const now = parseDateKey('2026-12-10');
const base = { target: 800_000, saved: 650_000, monthlyContribution: 25_000, now };

describe('goalProgress', () => {
  it('needs the remaining amount spread over the months to the deadline', () => {
    const progress = goalProgress({ ...base, deadline: parseDateKey('2027-06-10') });
    expect(progress.remaining).toBe(150_000);
    expect(progress.monthsLeft).toBe(6);
    expect(progress.monthlyNeeded).toBe(25_000);
    expect(progress.etaMonths).toBe(6);
    expect(progress.status).toBe('ON_TRACK');
  });

  it('is behind when the planned contribution arrives after the deadline', () => {
    const progress = goalProgress({
      ...base,
      monthlyContribution: 10_000,
      deadline: parseDateKey('2027-03-10'),
    });
    expect(progress.status).toBe('BEHIND');
    expect(progress.shortfall).toBe(progress.monthlyNeeded! - 10_000);
  });

  it('is behind with a deadline and no planned contribution', () => {
    const progress = goalProgress({
      ...base,
      monthlyContribution: 0,
      deadline: parseDateKey('2027-06-10'),
    });
    expect(progress.etaDate).toBeNull();
    expect(progress.status).toBe('BEHIND');
  });

  it('is behind once the deadline has passed and money is still missing', () => {
    const progress = goalProgress({ ...base, deadline: parseDateKey('2026-12-01') });
    expect(progress.monthsLeft).toBe(0);
    expect(progress.monthlyNeeded).toBe(150_000);
    expect(progress.status).toBe('BEHIND');
  });

  it('has no pressure without a deadline', () => {
    const progress = goalProgress({ ...base, monthlyContribution: 0, deadline: null });
    expect(progress.monthlyNeeded).toBeNull();
    expect(progress.status).toBe('ON_TRACK');
  });

  it('is done at or above the target', () => {
    const progress = goalProgress({
      ...base,
      saved: 900_000,
      deadline: parseDateKey('2027-06-10'),
    });
    expect(progress).toMatchObject({
      status: 'DONE',
      percent: 100,
      remaining: 0,
      monthlyNeeded: 0,
    });
  });

  it('floors the percentage', () => {
    expect(goalProgress({ ...base, saved: 79_999, target: 800_000, deadline: null }).percent).toBe(
      9,
    );
  });
});
