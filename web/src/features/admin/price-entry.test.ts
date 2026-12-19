import { describe, expect, it } from 'vitest';
import { priceEntry } from './price-entry';

describe('admin price entry', () => {
  it('converts the base gold price to integer piastres', () => {
    expect(priceEntry('GOLD', '24', '4000', '')).toEqual({
      kind: 'GOLD',
      symbol: '24',
      price: 400000,
    });
    expect(priceEntry('GOLD', '21', '4000', '')).toBeNull();
  });

  it('normalizes symbols and rejects invalid prices and symbols', () => {
    expect(priceEntry('STOCK', ' comi ', '84.25', ' CIB ')).toEqual({
      kind: 'STOCK',
      symbol: 'COMI',
      price: 8425,
      name: 'CIB',
    });
    expect(priceEntry('CRYPTO', '!', '10', '')).toBeNull();
    expect(priceEntry('STOCK', 'COMI', '-1', '')).toBeNull();
  });
});
