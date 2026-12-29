import type { Budget, CreateBudget } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { say } from '@/lib/i18n/ui-text';

export const DEFAULT_ALERT_PERCENT = 80;

export interface BudgetFormState {
  name: string;
  amount: string;
  period: Budget['period'];
  categoryIds: string[];
  alertPercent: string;
}

export type BudgetFormErrors = Partial<
  Record<'name' | 'amount' | 'categoryIds' | 'alertPercent', string>
>;

export function initialBudgetState(budget?: Budget): BudgetFormState {
  if (!budget) {
    return {
      name: '',
      amount: '',
      period: 'MONTHLY',
      categoryIds: [],
      alertPercent: String(DEFAULT_ALERT_PERCENT),
    };
  }
  return {
    name: budget.name,
    amount: toPoundsText(budget.amount),
    period: budget.period,
    categoryIds: budget.categories.map((category) => category.id),
    alertPercent: String(budget.alertPercent),
  };
}

const alertOf = (text: string) => {
  const value = Number(text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  return Number.isInteger(value) && value >= 1 && value <= 100 ? value : null;
};

export function validateBudget(state: BudgetFormState): BudgetFormErrors {
  const errors: BudgetFormErrors = {};
  if (state.name.trim().length < 2)
    errors.name = say('اكتب اسم للميزانية.', 'Enter a budget name.');
  if (parsePounds(state.amount) === null) errors.amount = 'اكتب مبلغ أكبر من صفر.';
  if (state.categoryIds.length === 0)
    errors.categoryIds = say('اختار فئة واحدة على الأقل.', 'Select at least one category.');
  if (alertOf(state.alertPercent) === null)
    errors.alertPercent = say('اكتب نسبة من 1 لـ 100.', 'Enter a percentage from 1 to 100.');
  return errors;
}

export function toBudgetBody(state: BudgetFormState): CreateBudget {
  return {
    name: state.name.trim(),
    amount: parsePounds(state.amount) ?? 0,
    period: state.period,
    categoryIds: state.categoryIds,
    alertPercent: alertOf(state.alertPercent) ?? DEFAULT_ALERT_PERCENT,
  };
}

export const toggleCategory = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id];
