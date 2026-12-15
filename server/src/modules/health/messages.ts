import type { ComponentKey, HealthLabel, ReasonCode } from './scoring.js';

type Locale = 'ar' | 'en';
type Params = Record<string, number>;
type Text = (params: Params) => string;

const REASONS: Record<ComponentKey, Record<string, Record<Locale, Text>>> = {
  SAVINGS_RATE: {
    NO_INCOME: { ar: () => 'مفيش دخل متسجل لسه', en: () => 'No income recorded yet' },
    ON_TARGET: {
      ar: (p) => `بتدخر ${p.rate}% من دخلك، والهدف ${p.target}%`,
      en: (p) => `You save ${p.rate}% of your income, the goal is ${p.target}%`,
    },
    BELOW_TARGET: {
      ar: (p) => `بتدخر ${p.rate}% بس، والهدف ${p.target}%`,
      en: (p) => `You save only ${p.rate}%, the goal is ${p.target}%`,
    },
    NOT_SAVING: {
      ar: () => 'صرفك أكتر من دخلك، فمفيش ادخار',
      en: () => 'You spend more than you earn, so nothing is saved',
    },
  },
  EMERGENCY_FUND: {
    NO_SPENDING: {
      ar: () => 'مفيش مصروفات متسجلة نحسب عليها الطوارئ',
      en: () => 'No spending recorded to measure the fund against',
    },
    FULL: {
      ar: (p) => `الطوارئ بتغطي ${p.months} شهر، والهدف ${p.target}`,
      en: (p) => `Your fund covers ${p.months} months, the goal is ${p.target}`,
    },
    PARTIAL: {
      ar: (p) => `الطوارئ بتغطي ${p.months} شهر من ${p.target}`,
      en: (p) => `Your fund covers ${p.months} of ${p.target} months`,
    },
    EMPTY: {
      ar: () => 'مفيش صندوق طوارئ لسه',
      en: () => 'No emergency fund yet',
    },
  },
  DEBT_LOAD: {
    NONE: { ar: () => 'مفيش عليك ديون', en: () => 'You owe nothing' },
    NO_INCOME: {
      ar: () => 'عليك ديون ومفيش دخل متسجل',
      en: () => 'You have debts and no recorded income',
    },
    LIGHT: {
      ar: (p) => `ديونك بتساوي ${p.months} شهر من دخلك`,
      en: (p) => `Your debts equal ${p.months} months of income`,
    },
    HEAVY: {
      ar: (p) => `ديونك بتساوي ${p.months} شهر من دخلك، وده تقيل`,
      en: (p) => `Your debts equal ${p.months} months of income, which is heavy`,
    },
    OVERDUE: {
      ar: (p) => `${p.overdue} دين متأخر عن ميعاده`,
      en: (p) => `${p.overdue} of your debts are overdue`,
    },
  },
  FIXED_COSTS: {
    NO_INCOME: { ar: () => 'مفيش دخل متسجل لسه', en: () => 'No income recorded yet' },
    LOW: {
      ar: (p) => `الالتزامات ${p.share}% من الدخل، أقل من ${p.target}%`,
      en: (p) => `Fixed payments are ${p.share}% of income, under ${p.target}%`,
    },
    HIGH: {
      ar: (p) => `الالتزامات ${p.share}% من الدخل، أعلى من ${p.target}%`,
      en: (p) => `Fixed payments are ${p.share}% of income, above ${p.target}%`,
    },
  },
  BUDGET_ADHERENCE: {
    NO_BUDGETS: { ar: () => 'مفيش ميزانيات لسه', en: () => 'No budgets yet' },
    ALL_OK: { ar: () => 'كل ميزانياتك ماشية تمام', en: () => 'All your budgets are on track' },
    NEAR: {
      ar: () => 'فيه ميزانيات قربت توصل للحد',
      en: () => 'Some budgets are close to their limit',
    },
    OVER: {
      ar: (p) => `${p.over} من ${p.total} ميزانيات عدّت الحد`,
      en: (p) => `${p.over} of ${p.total} budgets went over`,
    },
  },
};

const TIPS: Record<ComponentKey, Record<Locale, string>> = {
  SAVINGS_RATE: {
    ar: 'علشان توصل 80: حوّل جزء من دخلك للادخار أول ما يوصل',
    en: 'To reach 80: move part of your income to savings as soon as it arrives',
  },
  EMERGENCY_FUND: {
    ar: 'علشان توصل 80: كمّل صندوق الطوارئ',
    en: 'To reach 80: build up your emergency fund',
  },
  DEBT_LOAD: {
    ar: 'علشان توصل 80: قلّل الديون وسدّد المتأخر منها',
    en: 'To reach 80: pay down debts, overdue ones first',
  },
  FIXED_COSTS: {
    ar: 'علشان توصل 80: قلّل الالتزامات الثابتة',
    en: 'To reach 80: bring your fixed payments down',
  },
  BUDGET_ADHERENCE: {
    ar: 'علشان توصل 80: التزم بحدود ميزانياتك',
    en: 'To reach 80: stay inside your budgets',
  },
};

const LABELS: Record<HealthLabel, Record<Locale, string>> = {
  EXCELLENT: { ar: 'ممتازة', en: 'Excellent' },
  GOOD: { ar: 'كويسة', en: 'Good' },
  FAIR: { ar: 'مقبولة', en: 'Fair' },
  POOR: { ar: 'محتاجة اهتمام', en: 'Needs attention' },
};

export const asLocale = (locale: string): Locale => (locale === 'en' ? 'en' : 'ar');

export function reasonText(key: ComponentKey, reason: ReasonCode, locale: Locale): string {
  const text = REASONS[key][reason.code];
  return text ? text[locale](reason.params) : '';
}

export const tipText = (key: ComponentKey, locale: Locale) => TIPS[key][locale];
export const labelText = (label: HealthLabel, locale: Locale) => LABELS[label][locale];
