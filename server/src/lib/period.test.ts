import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  addLocalMonths,
  dateKey,
  parseDateKey,
  periodContaining,
  previousPeriod,
  previousWeek,
  weekContaining,
} from './period.js';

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

describe('weekContaining', () => {
  it('starts weeks on Saturday at Cairo midnight', () => {
    const week = weekContaining(new Date('2026-12-14T10:00:00Z'));
    expect(dateKey(week.start)).toBe('2026-12-12');
    expect(dateKey(week.end)).toBe('2026-12-19');
  });

  it('keeps a Saturday in its own week and steps back one week', () => {
    const week = weekContaining(new Date('2026-12-12T09:00:00Z'));
    expect(dateKey(week.start)).toBe('2026-12-12');
    expect(dateKey(previousWeek(week).start)).toBe('2026-12-05');
  });
});

describe('addLocalMonths', () => {
  it('clamps to the end of a short month and returns to the anchor day', () => {
    const jan31 = parseDateKey('2027-01-31');
    const feb = addLocalMonths(jan31, 1, 31);
    expect(dateKey(feb)).toBe('2027-02-28');
    expect(dateKey(addLocalMonths(feb, 1, 31))).toBe('2027-03-31');
  });

  it('crosses years for quarterly and yearly steps', () => {
    expect(dateKey(addLocalMonths(parseDateKey('2026-11-15'), 3, 15))).toBe('2027-02-15');
    expect(dateKey(addLocalMonths(parseDateKey('2028-02-29'), 12, 29))).toBe('2029-02-28');
  });
});
