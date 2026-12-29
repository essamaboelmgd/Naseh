import type { FinancialPlan, HealthComponent } from '@/lib/api/client';
import { formatCount } from '@/lib/format';
import type { Locale } from '@/lib/i18n/translations';
import { say } from '@/lib/i18n/ui-text';
import { monthsLabel } from '@/features/goals/goal-text';

export type Strategy = FinancialPlan['settings']['strategy'];
export type BucketKey = FinancialPlan['buckets'][number]['key'];
export type Timeline = FinancialPlan['timeline'][number];

export const BUCKET_LABEL: Record<BucketKey, { title: string; note: string }> = {
  ESSENTIALS: { title: 'ضروريات', note: 'إيجار، فواتير، مواصلات، أكل البيت' },
  WANTS: { title: 'رغبات', note: 'خروج، طلبات، تسوق، اشتراكات' },
  SAVINGS: { title: 'ادخار واستثمار', note: 'طوارئ، أهداف، شهادات' },
  INVESTMENTS: { title: 'استثمار', note: 'دهب، صناديق، شهادات، أسهم' },
  DEBTS: { title: 'سداد ديون', note: 'أقساط وسلف عليك' },
};

export const BUCKET_BAR: Record<BucketKey, string> = {
  ESSENTIALS: 'bg-info-500',
  WANTS: 'bg-pink-500',
  SAVINGS: 'bg-brand-500',
  INVESTMENTS: 'bg-violet-500',
  DEBTS: 'bg-warning-500',
};

export const COMPONENT_LABEL: Record<HealthComponent['key'], string> = {
  SAVINGS_RATE: 'الادخار',
  EMERGENCY_FUND: 'الطوارئ',
  DEBT_LOAD: 'الديون',
  FIXED_COSTS: 'الالتزامات',
  BUDGET_ADHERENCE: 'الميزانيات',
};

export const STRATEGY_TITLE: Record<Strategy, string> = {
  RULE_50_30_20: '50 / 30 / 20',
  PAY_YOURSELF_FIRST: 'ادخر الأول',
};

export const STRATEGY_NOTE: Record<Strategy, string> = {
  RULE_50_30_20: 'ضروريات / رغبات / ادخار',
  PAY_YOURSELF_FIRST: 'خصص نسبة من المرتب للادخار',
};

export const splitLabel = (split: { essentials: number; wants: number; savings: number }) =>
  `${formatCount(split.essentials)} / ${formatCount(split.wants)} / ${formatCount(split.savings)}`;

/** The value of a pillar as the design writes it: "20%" or "1.5 شهر". */
export function componentValue(component: HealthComponent, locale: Locale = 'ar') {
  if (component.value === null) return '—';
  const rounded = Math.round(component.value * 10) / 10;
  if (component.unit === 'PERCENT') return `${formatCount(rounded)}%`;
  if (locale === 'ar' && !Number.isInteger(rounded)) return `${formatCount(rounded)} شهر`;
  return monthsLabel(rounded, locale);
}

export const componentTarget = (component: HealthComponent, locale: Locale = 'ar') =>
  component.unit === 'PERCENT'
    ? `${formatCount(component.target)}%`
    : monthsLabel(component.target, locale);

export const STATUS_TEXT: Record<HealthComponent['status'], string> = {
  GOOD: 'text-brand-600',
  FAIR: 'text-warning-700',
  POOR: 'text-danger-600',
  UNKNOWN: 'text-ink-600',
};

export const LABEL_TEXT = {
  EXCELLENT: 'text-brand-400',
  GOOD: 'text-brand-400',
  FAIR: 'text-accent-500',
  POOR: 'text-danger-600',
} as const;

export const BAND_COLORS = [
  'bg-danger-500',
  'bg-orange-400',
  'bg-accent-500',
  'bg-brand-400',
  'bg-brand-600',
] as const;

export const deltaText = (delta: number | null, locale: Locale = 'ar') => {
  if (delta === null || delta === 0) return null;
  const sign = delta > 0 ? '+' : '−';
  const count = formatCount(Math.abs(delta));
  const english = `${sign}${count} from last month`;
  return locale === 'en' ? english : say(`${sign}${count} من الشهر اللي فات`, english);
};
