import { describe, expect, it } from 'vitest';
import { counts, percent, rangeDays, streaks, totals } from './habit-stats.js';
import { dateKey } from '../../lib/period.js';

describe('habit statistics', () => {
  it('counts scheduled and checked unscheduled days but excludes future days', () => {
    const habit = {
      startsOn: '2026-12-01',
      weekdays: [1],
      checkedDays: new Set(['2026-12-02', '2026-12-28']),
    };
    expect(counts(habit, '2026-12-02', '2026-12-30')).toBe(true);
    expect(counts(habit, '2026-12-31', '2026-12-30')).toBe(false);
    expect(totals([habit], ['2026-12-28', '2026-12-29', '2026-12-31'], '2026-12-30')).toEqual({
      due: 1,
      done: 1,
      percent: 100,
    });
    expect(percent(0, 0)).toBeNull();
    expect(percent(1, 3)).toBe(33);
  });

  it('carries streaks across month edges and skips an unchecked today', () => {
    const habit = {
      startsOn: '2026-01-30',
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      checkedDays: new Set(['2026-01-30', '2026-01-31', '2026-02-01']),
    };
    expect(streaks(habit, '2026-02-02')).toEqual({ streak: 3, bestStreak: 3 });
    expect(rangeDays('2028-02')).toHaveLength(29);
    expect(rangeDays('2027-02')).toHaveLength(28);
  });

  it('uses Cairo days across UTC midnight', () => {
    expect(dateKey(new Date('2026-12-30T21:59:59.000Z'))).toBe('2026-12-30');
    expect(dateKey(new Date('2026-12-30T22:00:00.000Z'))).toBe('2026-12-31');
  });
});
