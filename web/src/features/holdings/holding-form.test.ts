import { describe, expect, it } from 'vitest';
import type { Holding } from '@/lib/api/client';
import {
  initialHoldingState,
  initialTradeState,
  parseCost,
  parseQuantity,
  parseRateBp,
  toAlertBody,
  toCreateBody,
  toTradeBody,
  validateAlert,
  validateHolding,
  validateTrade,
} from './holding-form';

const stock = { kind: 'STOCK', goldForm: null, unitPrice: 8400 } as unknown as Holding;

describe('parse helpers', () => {
  it('keeps quantities as strings within the allowed decimals', () => {
    expect(parseQuantity('2.5', 3)).toBe('2.5');
    expect(parseQuantity('2.5', 0)).toBeNull();
    expect(parseQuantity('0', 3)).toBeNull();
    expect(parseQuantity('1.2345', 3)).toBeNull();
  });

  it('reads Arabic digits in quantities', () => {
    expect(parseQuantity('٤٠', 0)).toBe('40');
  });

  it('turns pounds into piastres', () => {
    expect(parseCost('84.5')).toBe(8450);
    expect(parseCost('0')).toBeNull();
    expect(parseCost('0', true)).toBe(0);
    expect(parseCost('abc')).toBeNull();
  });

  it('turns a percent into basis points without float drift', () => {
    expect(parseRateBp('27')).toBe(2700);
    expect(parseRateBp('27.5')).toBe(2750);
    expect(parseRateBp('0.07')).toBe(7);
    expect(parseRateBp('27.555')).toBeNull();
  });
});

describe('holding form', () => {
  it('asks for the symbol, quantity and cost of a stock', () => {
    const errors = validateHolding(initialHoldingState('STOCK'));
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['symbol', 'quantity', 'cost']));
  });

  it('builds a stock body with an upper-cased symbol and piastres', () => {
    const state = {
      ...initialHoldingState('STOCK'),
      symbol: 'comi',
      quantity: '40',
      cost: '3220',
    };
    expect(validateHolding(state)).toEqual({});
    expect(toCreateBody(state)).toMatchObject({
      kind: 'STOCK',
      symbol: 'COMI',
      quantity: '40',
      totalCost: 322000,
    });
  });

  it('only sends the karat for gold in grams', () => {
    const grams = { ...initialHoldingState('GOLD'), quantity: '10', cost: '45000' };
    expect(toCreateBody(grams)).toMatchObject({ goldForm: 'GRAMS', karat: 21 });
    const pounds = { ...grams, goldForm: 'POUND' as const };
    expect(toCreateBody(pounds)).not.toHaveProperty('karat');
  });
});

describe('trade form', () => {
  it('starts from the current price in pounds', () => {
    expect(initialTradeState(stock).price).toBe('84');
  });

  it('rejects an empty trade and accepts a filled one', () => {
    const empty = initialTradeState(stock);
    expect(Object.keys(validateTrade(stock, { ...empty, price: '' }))).toEqual(
      expect.arrayContaining(['quantity', 'price']),
    );
    expect(validateTrade(stock, { ...empty, quantity: '10' })).toEqual({});
  });

  it('sends a unit price or a total depending on the mode', () => {
    const state = { ...initialTradeState(stock), quantity: '10', price: '90' };
    expect(toTradeBody(stock, state)).toMatchObject({ quantity: '10', unitPrice: 9000 });
    expect(toTradeBody(stock, { ...state, priceMode: 'TOTAL' })).toMatchObject({
      totalAmount: 9000,
    });
  });
});

describe('alert form', () => {
  it('needs a symbol and a target', () => {
    expect(
      Object.keys(validateAlert({ kind: 'STOCK', symbol: '', direction: 'BELOW', target: '' })),
    ).toEqual(['symbol', 'target']);
  });

  it('builds the body in piastres', () => {
    expect(
      toAlertBody({ kind: 'STOCK', symbol: 'comi', direction: 'BELOW', target: '78' }),
    ).toEqual({ kind: 'STOCK', symbol: 'COMI', direction: 'BELOW', target: 7800 });
  });
});
