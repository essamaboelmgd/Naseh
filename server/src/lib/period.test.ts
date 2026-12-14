import { describe, expect, it } from 'vitest';
import { addLocalDays, dateKey, periodContaining, previousPeriod } from './period.js';

const iso = (date: Date) => date.toISOString();

describe('periodContaining', () => {
  it('starts calendar months at Cairo midnight', () => {
    const period = periodContaining(new Date('2026-12-14T10:00:00Z'));
    expect(iso(period.start)).toBe('2026-11-30T22:00:00.000Z');
    expect(iso(period.end)).toBe('2026-12-31T22:00:00.000Z');
  });

  it('starts the month on the salary day', () => {
    const period = periodContaining(new Date('2026-12-14T10:00:00Z'), 25);
    expect(dateKey(period.start)).toBe('2026-11-25');
    expect(dateKey(period.end)).toBe('2026-12-25');
  });

  it('moves to the new month on payday itself', () => {
    const period = periodContaining(new Date('2026-12-25T08:00:00Z'), 25);
    expect(dateKey(period.start)).toBe('2026-12-25');
  });

  it('uses the last day of short months for a salary day of 31', () => {
    const period = periodContaining(new Date('2027-02-15T10:00:00Z'), 31);
    expect(dateKey(period.start)).toBe('2027-01-31');
    expect(dateKey(period.end)).toBe('2027-02-28');
  });

  it('crosses the year boundary', () => {
    const period = periodContaining(new Date('2027-01-03T10:00:00Z'), 25);
    expect(dateKey(period.start)).toBe('2026-12-25');
    expect(dateKey(previousPeriod(period, 25).start)).toBe('2026-11-25');
  });

  it('follows Cairo summer time', () => {
    const period = periodContaining(new Date('2026-07-10T10:00:00Z'));
    expect(iso(period.start)).toBe('2026-06-30T21:00:00.000Z');
  });
});

describe('addLocalDays', () => {
  it('lands on Cairo midnight of the following day', () => {
    expect(dateKey(addLocalDays(new Date('2026-12-14T23:30:00Z'), 1))).toBe('2026-12-16');
  });
});
