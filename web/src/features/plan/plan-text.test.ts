import { describe, expect, it } from 'vitest';
import type { HealthComponent } from '@/lib/api/client';
import { deltaText } from './plan-text';
import { componentTarget, componentValue, splitLabel } from './plan-text';

const component = (overrides: Partial<HealthComponent>): HealthComponent => ({
  key: 'SAVINGS_RATE',
  weight: 25,
  score: 80,
  status: 'GOOD',
  value: 20,
  target: 20,
  unit: 'PERCENT',
  reason: { code: 'X', text: '' },
  ...overrides,
});

describe('plan text', () => {
  it('writes percent and month pillars the way the design does', () => {
    expect(componentValue(component({}))).toBe('20%');
    expect(componentValue(component({ unit: 'MONTHS', value: 1.46 }))).toBe('1.5 شهر');
    expect(componentTarget(component({ unit: 'MONTHS', target: 1 }), 'en')).toBe('1 month');
    expect(componentValue(component({ value: null }))).toBe('—');
  });

  it('labels a split and a score change', () => {
    expect(splitLabel({ essentials: 50, wants: 30, savings: 20 })).toBe('50 / 30 / 20');
    expect(deltaText(6)).toBe('+6 من الشهر اللي فات');
    expect(deltaText(-3)).toBe('−3 من الشهر اللي فات');
    expect(deltaText(0)).toBeNull();
    expect(deltaText(null)).toBeNull();
  });
});
