import { describe, expect, it } from 'vitest';
import { daysUntil, formatDay, formatPhone, formatPiastres, parsePounds } from './format';

describe('format', () => {
  it('turns piastres into pounds with Arabic digits', () => {
    expect(formatPiastres(59900)).toBe('٥٩٩ ج.م');
    expect(formatPiastres(1050)).toBe('١٠٫٥ ج.م');
  });

  it('shows Egyptian numbers in local form', () => {
    expect(formatPhone('+201012345678')).toBe('010 1234 5678');
    expect(formatPhone(null)).toBe('');
  });

  it('counts whole days left, never negative', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    expect(daysUntil('2026-01-08T00:00:00Z', now)).toBe(7);
    expect(daysUntil('2025-12-01T00:00:00Z', now)).toBe(0);
  });
});

describe('parsePounds', () => {
  it('reads English and Arabic digits, separators and piastres', () => {
    expect(parsePounds('185')).toBe(18_500);
    expect(parsePounds('١٨٥')).toBe(18_500);
    expect(parsePounds('12,000')).toBe(1_200_000);
    expect(parsePounds('٢٫٥')).toBe(250);
    expect(parsePounds('0.5')).toBe(50);
  });

  it('refuses empty, zero, negative and over-precise amounts', () => {
    expect(parsePounds('')).toBeNull();
    expect(parsePounds('0')).toBeNull();
    expect(parsePounds('-5')).toBeNull();
    expect(parsePounds('1.234')).toBeNull();
    expect(parsePounds('abc')).toBeNull();
  });
});

describe('formatDay', () => {
  it('names today and yesterday', () => {
    const now = new Date('2026-12-14T12:00:00');
    expect(formatDay('2026-12-14T08:00:00', now)).toBe('النهارده');
    expect(formatDay('2026-12-13T23:00:00', now)).toBe('امبارح');
  });
});
