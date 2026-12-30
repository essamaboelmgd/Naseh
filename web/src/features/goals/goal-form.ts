import type { AddGoalContribution, CreateGoal, Goal } from '@/lib/api/client';
import { parsePounds, toPoundsText } from '@/lib/format';
import { toDateKey } from '@/lib/date-key';

export interface GoalFormState {
  name: string;
  icon: Goal['icon'];
  tone: Goal['tone'];
  target: string;
  monthly: string;
  deadline: string;
  priority: boolean;
  note: string;
}

export type GoalFormErrors = Partial<Record<'name' | 'target' | 'monthly', string>>;

export function initialGoalState(goal?: Goal): GoalFormState {
  if (!goal) {
    return {
      name: '',
      icon: 'sparkles',
      tone: 'green',
      target: '',
      monthly: '',
      deadline: '',
      priority: false,
      note: '',
    };
  }
  return {
    name: goal.name,
    icon: goal.icon,
    tone: goal.tone,
    target: toPoundsText(goal.targetAmount),
    monthly: goal.monthlyContribution > 0 ? toPoundsText(goal.monthlyContribution) : '',
    deadline: goal.deadline ?? '',
    priority: goal.priority,
    note: goal.note ?? '',
  };
}

const amountError = () => say('اكتب مبلغ أكبر من صفر.', 'Enter an amount greater than zero.');

export function validateGoal(state: GoalFormState): GoalFormErrors {
  const errors: GoalFormErrors = {};
  if (state.name.trim().length < 2) errors.name = say('اكتب اسم للهدف.', 'Enter a goal name.');
  if (parsePounds(state.target) === null) errors.target = amountError();
  if (state.monthly.trim() !== '' && parsePounds(state.monthly) === null) {
    errors.monthly = say(
      'اكتب مبلغ أكبر من صفر أو سيبه فاضي.',
      'Enter an amount above zero or leave it blank.',
    );
  }
  return errors;
}

export function toGoalBody(state: GoalFormState): CreateGoal {
  return {
    name: state.name.trim(),
    icon: state.icon,
    tone: state.tone,
    priority: state.priority,
    targetAmount: parsePounds(state.target) ?? 0,
    monthlyContribution: parsePounds(state.monthly) ?? 0,
    deadline: state.deadline || null,
    note: state.note.trim() || null,
  };
}

export interface ContributionFormState {
  amount: string;
  accountId: string;
  note: string;
  day: string;
}

export const initialContribution = (amount = '', now = new Date()): ContributionFormState => ({
  amount,
  accountId: '',
  note: '',
  day: toDateKey(now),
});

export function validateContribution(state: ContributionFormState) {
  return parsePounds(state.amount) === null ? amountError() : undefined;
}

export function toContributionBody(
  type: AddGoalContribution['type'],
  state: ContributionFormState,
  today = toDateKey(new Date()),
): AddGoalContribution {
  return {
    type,
    amount: parsePounds(state.amount) ?? 0,
    accountId: state.accountId || null,
    note: state.note.trim() || null,
    ...(state.day && state.day !== today
      ? { occurredAt: new Date(`${state.day}T12:00:00`).toISOString() }
      : {}),
  };
}
import { say } from '@/lib/i18n/ui-text';
