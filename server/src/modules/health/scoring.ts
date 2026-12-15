export const COMPONENT_KEYS = [
  'SAVINGS_RATE',
  'EMERGENCY_FUND',
  'DEBT_LOAD',
  'FIXED_COSTS',
  'BUDGET_ADHERENCE',
] as const;
export type ComponentKey = (typeof COMPONENT_KEYS)[number];

export const WEIGHTS: Record<ComponentKey, number> = {
  SAVINGS_RATE: 30,
  EMERGENCY_FUND: 25,
  DEBT_LOAD: 20,
  FIXED_COSTS: 15,
  BUDGET_ADHERENCE: 10,
};

export const SAVINGS_TARGET_PERCENT = 20;
export const FIXED_COSTS_GOOD_PERCENT = 35;
export const FIXED_COSTS_BAD_PERCENT = 60;
export const DEBT_BAD_MONTHS_OF_INCOME = 3;
export const OVERDUE_DEBT_PENALTY = 15;
export const NEAR_BUDGET_SCORE = 60;
export const IMPROVEMENT_TARGET = 80;

export type BudgetState = 'ON_TRACK' | 'NEAR' | 'OVER';
export type ComponentStatus = 'GOOD' | 'FAIR' | 'POOR' | 'UNKNOWN';
export type HealthLabel = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR';

export interface HealthInputs {
  /** Money in and out over the measured period, piastres. */
  income: number;
  spending: number;
  /** The income the plan expects this period. */
  expectedIncome: number;
  /** Fixed payments due this period. */
  obligations: number;
  borrowed: number;
  overdueDebts: number;
  emergencySaved: number;
  monthlySpending: number;
  emergencyTargetMonths: number;
  budgets: BudgetState[];
}

export interface ReasonCode {
  code: string;
  params: Record<string, number>;
}

export interface ScoredComponent {
  key: ComponentKey;
  weight: number;
  score: number | null;
  status: ComponentStatus;
  value: number | null;
  target: number;
  unit: 'PERCENT' | 'MONTHS';
  reason: ReasonCode;
}

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const oneDecimal = (value: number) => Math.round(value * 10) / 10;

const statusOf = (score: number | null): ComponentStatus =>
  score === null ? 'UNKNOWN' : score >= 75 ? 'GOOD' : score >= 45 ? 'FAIR' : 'POOR';

function component(
  key: ComponentKey,
  score: number | null,
  value: number | null,
  target: number,
  unit: ScoredComponent['unit'],
  reason: ReasonCode,
): ScoredComponent {
  return { key, weight: WEIGHTS[key], score, status: statusOf(score), value, target, unit, reason };
}

function savingsRate(input: HealthInputs) {
  const target = SAVINGS_TARGET_PERCENT;
  if (input.income <= 0) {
    return component('SAVINGS_RATE', null, null, target, 'PERCENT', {
      code: 'NO_INCOME',
      params: {},
    });
  }
  const rate = oneDecimal(((input.income - input.spending) / input.income) * 100);
  const score = clamp((rate / target) * 100);
  const code = rate >= target ? 'ON_TARGET' : rate > 0 ? 'BELOW_TARGET' : 'NOT_SAVING';
  return component('SAVINGS_RATE', score, rate, target, 'PERCENT', {
    code,
    params: { rate, target },
  });
}

function emergencyFund(input: HealthInputs) {
  const target = input.emergencyTargetMonths;
  if (input.monthlySpending <= 0) {
    return component('EMERGENCY_FUND', null, null, target, 'MONTHS', {
      code: 'NO_SPENDING',
      params: {},
    });
  }
  const months = oneDecimal(input.emergencySaved / input.monthlySpending);
  const score = clamp((months / target) * 100);
  const code = months >= target ? 'FULL' : months > 0 ? 'PARTIAL' : 'EMPTY';
  return component('EMERGENCY_FUND', score, months, target, 'MONTHS', {
    code,
    params: { months, target },
  });
}

function debtLoad(input: HealthInputs) {
  const target = 1;
  if (input.borrowed <= 0) {
    return component('DEBT_LOAD', 100, 0, target, 'MONTHS', { code: 'NONE', params: {} });
  }
  if (input.expectedIncome <= 0) {
    return component('DEBT_LOAD', 0, null, target, 'MONTHS', { code: 'NO_INCOME', params: {} });
  }
  const months = oneDecimal(input.borrowed / input.expectedIncome);
  const base = 100 - (months / DEBT_BAD_MONTHS_OF_INCOME) * 100;
  const score = clamp(base - input.overdueDebts * OVERDUE_DEBT_PENALTY);
  const code = input.overdueDebts > 0 ? 'OVERDUE' : score >= 70 ? 'LIGHT' : 'HEAVY';
  return component('DEBT_LOAD', score, months, target, 'MONTHS', {
    code,
    params: { months, overdue: input.overdueDebts },
  });
}

function fixedCosts(input: HealthInputs) {
  const target = FIXED_COSTS_GOOD_PERCENT;
  if (input.expectedIncome <= 0) {
    return component('FIXED_COSTS', null, null, target, 'PERCENT', {
      code: 'NO_INCOME',
      params: {},
    });
  }
  const share = oneDecimal((input.obligations / input.expectedIncome) * 100);
  const span = FIXED_COSTS_BAD_PERCENT - FIXED_COSTS_GOOD_PERCENT;
  const score = clamp(100 - ((share - FIXED_COSTS_GOOD_PERCENT) / span) * 100);
  const code = share <= target ? 'LOW' : 'HIGH';
  return component('FIXED_COSTS', score, share, target, 'PERCENT', {
    code,
    params: { share, target },
  });
}

function budgetAdherence(input: HealthInputs) {
  if (input.budgets.length === 0) {
    return component('BUDGET_ADHERENCE', null, null, 100, 'PERCENT', {
      code: 'NO_BUDGETS',
      params: {},
    });
  }
  const points: number[] = input.budgets.map((state) =>
    state === 'OVER' ? 0 : state === 'NEAR' ? NEAR_BUDGET_SCORE : 100,
  );
  const score = clamp(points.reduce((sum, point) => sum + point, 0) / points.length);
  const over = input.budgets.filter((state) => state === 'OVER').length;
  const code = over > 0 ? 'OVER' : score === 100 ? 'ALL_OK' : 'NEAR';
  return component('BUDGET_ADHERENCE', score, score, 100, 'PERCENT', {
    code,
    params: { over, total: input.budgets.length },
  });
}

export const labelOf = (score: number): HealthLabel =>
  score >= 80 ? 'EXCELLENT' : score >= 60 ? 'GOOD' : score >= 40 ? 'FAIR' : 'POOR';

/**
 * Deterministic 0-100 score. Each component scores itself, or is left out (null) when
 * the data to judge it does not exist; the total is the weighted mean of the rest, so a
 * missing budget never drags a user down. Having no debt says nothing about the rest of
 * someone's finances, so with only the debt part to judge there is no score yet.
 */
export function scoreHealth(input: HealthInputs) {
  const components = [
    savingsRate(input),
    emergencyFund(input),
    debtLoad(input),
    fixedCosts(input),
    budgetAdherence(input),
  ];
  const scored = components.filter((entry) => entry.score !== null);
  const weight = scored.reduce((sum, entry) => sum + entry.weight, 0);
  const judgeable = scored.some((entry) => entry.key !== 'DEBT_LOAD');
  const total = !judgeable
    ? null
    : Math.round(
        scored.reduce((sum, entry) => sum + (entry.score ?? 0) * entry.weight, 0) / weight,
      );

  const focus = scored
    .filter((entry) => (entry.score ?? 100) < 100)
    .sort((a, b) => (100 - (b.score ?? 0)) * b.weight - (100 - (a.score ?? 0)) * a.weight)[0];

  return {
    score: total,
    label: total === null ? null : labelOf(total),
    components,
    focus: total !== null && total < IMPROVEMENT_TARGET && focus ? focus.key : null,
  };
}
