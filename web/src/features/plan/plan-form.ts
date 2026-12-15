import type { UpdatePlan } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import type { Strategy } from './plan-text';

export interface PlanFormState {
  strategy: Strategy;
  savingsPercent: string;
  expectedIncome: string;
  emergencyMonths: string;
}

export type PlanFormErrors = Partial<
  Record<'savingsPercent' | 'expectedIncome' | 'emergencyMonths', string>
>;

const toInt = (text: string) => {
  const value = Number(text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  return Number.isInteger(value) ? value : null;
};

export function initialPlanState(settings: {
  strategy: Strategy;
  savingsPercent: number;
  expectedIncome: number | null;
  emergencyMonths: number;
}): PlanFormState {
  return {
    strategy: settings.strategy,
    savingsPercent: String(settings.savingsPercent),
    expectedIncome: settings.expectedIncome === null ? '' : toPoundsText(settings.expectedIncome),
    emergencyMonths: String(settings.emergencyMonths),
  };
}

export function validatePlan(state: PlanFormState): PlanFormErrors {
  const errors: PlanFormErrors = {};
  const percent = toInt(state.savingsPercent);
  if (percent === null || percent < 0 || percent > 100)
    errors.savingsPercent = 'اكتب نسبة من 0 لـ 100.';
  if (state.expectedIncome.trim() !== '' && parsePounds(state.expectedIncome) === null) {
    errors.expectedIncome = 'اكتب مبلغ أكبر من صفر أو سيبه فاضي.';
  }
  const months = toInt(state.emergencyMonths);
  if (months === null || months < 1 || months > 24)
    errors.emergencyMonths = 'اكتب عدد شهور من 1 لـ 24.';
  return errors;
}

export function toPlanBody(state: PlanFormState): UpdatePlan {
  return {
    strategy: state.strategy,
    savingsPercent: toInt(state.savingsPercent) ?? 0,
    expectedIncome: state.expectedIncome.trim() === '' ? null : parsePounds(state.expectedIncome),
    emergencyMonths: toInt(state.emergencyMonths) ?? 6,
  };
}
