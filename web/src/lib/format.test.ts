import { describe, expect, it } from 'vitest';
import {
  daysUntil,
  formatBp,
  formatDay,
  formatPhone,
  formatPiastres,
  formatQuantity,
  formatShare,
  formatSignedBp,
  formatUnitPrice,
  parsePounds,
} from './format';

describe('format', () => {
  it('turns piastres into pounds with Arabic digits', () => {
    expect(formatPiastres(59900)).toBe('599 ج.م');
    expect(formatPiastres(1050)).toBe('10.5 ج.م');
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
    expect(parsePounds('0.29')).toBe(29);
    expect(parsePounds('999999999999999999999')).toBeNull();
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

describe('market formats', () => {
  it('writes basis points as a signed percent', () => {
    expect(formatBp(550)).toBe('5.5%');
    expect(formatSignedBp(420)).toBe('+ 4.2%');
    expect(formatSignedBp(-90)).toBe('− 0.9%');
    expect(formatSignedBp(0)).toBe('0%');
  });

  it('rounds a legend share but never shows a real share as zero', () => {
    expect(formatShare(6732)).toBe('67%');
    expect(formatShare(40)).toBe('<1%');
    expect(formatShare(0)).toBe('0%');
  });

  it('shows unit prices with two decimals and compacts millions', () => {
    expect(formatUnitPrice(8400)).toBe('84.00');
    expect(formatUnitPrice(319_000_000)).toBe('3.19M');
  });

  it('drops the trailing zeros of a quantity', () => {
    expect(formatQuantity('40.000')).toBe('40');
    expect(formatQuantity('0.00420000')).toBe('0.0042');
    expect(formatQuantity('1500')).toBe('1,500');
  });
});
