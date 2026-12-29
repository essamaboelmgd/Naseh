import type { UpdatePlan } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';
import type { Strategy } from './plan-text';

export interface PlanFormState {
  strategy: Strategy;
  savingsPercent: string;
  custom: boolean;
  essentials: string;
  wants: string;
  savings: string;
  investmentPercent: string;
  expectedIncome: string;
  emergencyMonths: string;
}

export type PlanFormErrors = Partial<
  Record<
    'savingsPercent' | 'expectedIncome' | 'emergencyMonths' | 'allocation' | 'investmentPercent',
    string
  >
>;

const toInt = (text: string) => {
  if (!text.trim()) return null;
  const value = Number(text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  return Number.isInteger(value) ? value : null;
};

export function initialPlanState(settings: {
  strategy: Strategy;
  savingsPercent: number;
  expectedIncome: number | null;
  emergencyMonths: number;
  allocation?: { essentials: number; wants: number; savings: number } | null;
  investmentPercent?: number;
}): PlanFormState {
  return {
    strategy: settings.strategy,
    savingsPercent: String(settings.savingsPercent),
    custom: Boolean(settings.allocation),
    essentials: String(settings.allocation?.essentials ?? 50),
    wants: String(settings.allocation?.wants ?? 30),
    savings: String(settings.allocation?.savings ?? 20),
    investmentPercent: String(settings.investmentPercent ?? 0),
    expectedIncome: settings.expectedIncome === null ? '' : toPoundsText(settings.expectedIncome),
    emergencyMonths: String(settings.emergencyMonths),
  };
}

export function validatePlan(state: PlanFormState): PlanFormErrors {
  const errors: PlanFormErrors = {};
  const percent = toInt(state.savingsPercent);
  if (percent === null || percent < 1 || percent > 90)
    errors.savingsPercent = say('اكتب نسبة من 1 لـ 90.', 'Enter a percentage from 1 to 90.');
  if (state.custom) {
    const values = [state.essentials, state.wants, state.savings].map(toInt);
    if (
      values.some((value) => value === null || value < 0 || value > 100) ||
      values.reduce<number>((sum, value) => sum + (value ?? 0), 0) !== 100
    )
      errors.allocation = say(
        'لازم مجموع نسب الخطة يكون 100%.',
        'The plan percentages must add up to 100%.',
      );
  }
  const investment = toInt(state.investmentPercent);
  if (investment === null || investment < 0 || investment > 100)
    errors.investmentPercent = say('اكتب نسبة من 0 لـ 100.', 'Enter a percentage from 0 to 100.');
  if (state.expectedIncome.trim() !== '' && parsePounds(state.expectedIncome) === null) {
    errors.expectedIncome = say(
      'اكتب مبلغ أكبر من صفر أو سيبه فاضي.',
      'Enter an amount greater than zero or leave it blank.',
    );
  }
  const months = toInt(state.emergencyMonths);
  if (months === null || months < 1 || months > 24)
    errors.emergencyMonths = say(
      'اكتب عدد شهور من 1 لـ 24.',
      'Enter a number of months from 1 to 24.',
    );
  return errors;
}

export function toPlanBody(state: PlanFormState): UpdatePlan {
  return {
    strategy: state.strategy,
    allocation: state.custom
      ? {
          essentials: toInt(state.essentials) ?? 0,
          wants: toInt(state.wants) ?? 0,
          savings: toInt(state.savings) ?? 0,
        }
      : null,
    investmentPercent: toInt(state.investmentPercent) ?? 0,
    savingsPercent: toInt(state.savingsPercent) ?? 0,
    expectedIncome: state.expectedIncome.trim() === '' ? null : parsePounds(state.expectedIncome),
    emergencyMonths: toInt(state.emergencyMonths) ?? 6,
  };
}
