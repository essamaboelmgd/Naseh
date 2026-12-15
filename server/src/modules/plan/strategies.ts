export type StrategyCode = 'RULE_50_30_20' | 'PAY_YOURSELF_FIRST';

export interface Split {
  essentials: number;
  wants: number;
  savings: number;
}

export const DEFAULT_SAVINGS_PERCENT = 20;
const ESSENTIALS_TO_WANTS = [5, 3] as const;

/**
 * 50/30/20 is fixed. Pay-yourself-first sets savings aside off the top and shares the
 * rest between needs and wants in the same 5:3 proportion.
 */
export function splitFor(strategy: StrategyCode, savingsPercent: number): Split {
  if (strategy === 'RULE_50_30_20') return { essentials: 50, wants: 30, savings: 20 };
  const rest = 100 - savingsPercent;
  const [needs, wants] = ESSENTIALS_TO_WANTS;
  const essentials = Math.round((rest * needs) / (needs + wants));
  return { essentials, wants: rest - essentials, savings: savingsPercent };
}
