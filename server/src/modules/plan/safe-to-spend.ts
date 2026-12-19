import { sumMoney } from '../../lib/money.js';

export type SafeToSpendStatus = 'OK' | 'TODAY_USED' | 'OVER' | 'NO_INCOME';

export interface SafeToSpendInput {
  expectedIncome: number;
  obligations: number;
  goalContributions: number;
  reservations?: number;
  spentBeforeToday: number;
  spentToday: number;
  daysLeft: number;
}

/**
 * What can be spent on everyday things: the income expected this period, minus every
 * obligation due in it and what is set aside for goals, minus what was already spent.
 * That remainder is shared evenly over the days left, today included.
 */
export function safeToSpend(input: SafeToSpendInput) {
  const daysLeft = Math.max(1, input.daysLeft);
  const pool = sumMoney([
    input.expectedIncome,
    -input.obligations,
    -input.goalContributions,
    -(input.reservations ?? 0),
  ]);
  const remainingAtDayStart = sumMoney([pool, -input.spentBeforeToday]);
  const dailyAllowance = remainingAtDayStart > 0 ? Math.floor(remainingAtDayStart / daysLeft) : 0;
  const availableToday = Math.max(0, sumMoney([dailyAllowance, -input.spentToday]));
  const remaining = sumMoney([remainingAtDayStart, -input.spentToday]);

  const status: SafeToSpendStatus =
    input.expectedIncome <= 0
      ? 'NO_INCOME'
      : remaining < 0
        ? 'OVER'
        : availableToday === 0
          ? 'TODAY_USED'
          : 'OK';

  return {
    pool,
    remaining,
    overspent: Math.max(0, -remaining),
    dailyAllowance,
    availableToday,
    status,
  };
}
