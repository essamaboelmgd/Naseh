import { describe, expect, it } from 'vitest';
import {
  addDays,
  cairoDateKey,
  isDateKey,
  monthEnd,
  monthStart,
  toDateKey,
  todayKey,
} from './date-key';

describe('date keys', () => {
  it('formats a local date without shifting the day', () => {
    expect(toDateKey(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
    expect(todayKey(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
  });

  it('rejects dates that do not exist', () => {
    expect(isDateKey('2026-02-28')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('26-02-01')).toBe(false);
  });

  it('adds days across month ends and finds month bounds', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(monthStart(2026, 1)).toBe('2026-02-01');
    expect(monthEnd(2026, 1)).toBe('2026-02-28');
  });

  it('names the Cairo day of an instant, whatever the browser zone', () => {
    expect(cairoDateKey('2026-12-14T10:30:00.000Z')).toBe('2026-12-14');
    expect(cairoDateKey('2026-12-14T22:30:00.000Z')).toBe('2026-12-15');
  });
});
