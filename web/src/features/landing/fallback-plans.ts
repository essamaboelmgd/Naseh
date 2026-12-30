import type { Plan, PlanLimits } from '@/lib/api/client';

const EVERYTHING: PlanLimits = {
  accounts: null,
  budgets: null,
  goals: null,
  holdings: null,
  bankSenders: null,
  aiQuestionsPerMonth: null,
  familyMembers: null,
  statementImport: true,
  receiptScan: true,
  exports: true,
  fullHistory: true,
};

const unpriced = { monthlyPrice: 0, yearlyPrice: 0, customDays: null, customPrice: null };

/** Shown in the prerendered page and when the price list cannot be read; carries no prices. */
export const FALLBACK_PLANS: Plan[] = [
  {
    ...unpriced,
    code: 'FREE',
    name: 'مجاني',
    nameEn: 'Free',
    description: 'كل اللي تحتاجه عشان تفهم فلوسك وتمشي على خطة.',
    descriptionEn: 'Everything you need to understand your money and follow a plan.',
    highlighted: false,
    limits: { ...EVERYTHING, aiQuestionsPerMonth: 0, receiptScan: false },
  },
  {
    ...unpriced,
    code: 'PREMIUM',
    name: 'بريميوم',
    nameEn: 'Premium',
    description: 'كل حاجة في المجاني، ومعاها ناصح بيرد عليك ويقرا إيصالاتك وصوتك.',
    descriptionEn: 'Everything in Free, plus Naseh answers you and reads your receipts and voice.',
    highlighted: true,
    limits: EVERYTHING,
  },
];
