import { describe, expect, it } from 'vitest';
import { daysUntil, formatPhone, formatPiastres } from './format';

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
