import { describe, expect, it } from 'vitest';
import type { Holding } from '@/lib/api/client';
import { inTab, kindsFor, parseTab } from './investment-tabs';

const holding = (kind: Holding['kind']) => ({ kind }) as Holding;

describe('investment tabs', () => {
  it('falls back to all for an unknown tab', () => {
    expect(parseTab('nope')).toBe('all');
    expect(parseTab(null)).toBe('all');
    expect(parseTab('crypto')).toBe('crypto');
  });

  it('keeps gold out of the investments screen', () => {
    expect(inTab(holding('GOLD'), 'all')).toBe(false);
    expect(inTab(holding('STOCK'), 'all')).toBe(true);
  });

  it('groups real estate and other assets together', () => {
    expect(inTab(holding('REAL_ESTATE'), 'other')).toBe(true);
    expect(inTab(holding('FUND'), 'other')).toBe(true);
    expect(kindsFor('other')).toBe('REAL_ESTATE,OTHER,FUND');
  });
});
