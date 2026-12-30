import type { Plan, PlanLimits, QuoteRequest } from '@/lib/api/client';

export const PLAN_NAMES = {
  FREE: 'مجاني',
  PREMIUM: 'بريميوم',
  FAMILY: 'العيلة',
};

const quota = (
  value: number | null,
  unit: string,
  unlimited: string,
  tr: (text: string) => string,
) => (value === null ? tr(unlimited) : `${value} ${tr(unit)}`);

export function planHighlights(
  limits: PlanLimits,
  tr: (text: string) => string = (text) => text,
): string[] {
  return [
    ...(limits.aiQuestionsPerMonth === 0
      ? []
      : [quota(limits.aiQuestionsPerMonth, 'سؤال لناصح في الشهر', 'اسأل ناصح بلا حد', tr)]),
    ...(limits.receiptScan ? [tr('قراية الإيصالات والتسجيل بالصوت')] : []),
    quota(limits.accounts, 'حسابات', 'حسابات وعمليات بلا حد', tr),
    quota(
      limits.bankSenders,
      'بنك بيتسجّل من رسايله على أندرويد',
      'تسجيل من رسايل كل البنوك على أندرويد',
      tr,
    ),
    quota(limits.budgets, 'ميزانيات', 'ميزانيات بلا حد', tr),
    quota(limits.goals, 'أهداف', 'أهداف بلا حد', tr),
    quota(limits.holdings, 'استثمارات', 'دهب وشهادات واستثمارات بلا حد', tr),
    ...(limits.familyMembers === null
      ? [tr('حساب عيلة بعدد أفراد بلا حد')]
      : limits.familyMembers > 1
        ? [`${tr('حساب عيلة لحد')} ${limits.familyMembers} ${tr('أفراد')}`]
        : []),
    ...(limits.statementImport ? [tr('استيراد كشوف الحساب')] : []),
    ...(limits.exports ? [tr('تصدير Excel وPDF')] : []),
  ];
}

export function soldTerms(
  plan: Plan,
): { value: QuoteRequest['term']; label: string; price: number }[] {
  return [
    { value: 'MONTH' as const, label: 'شهر', price: plan.monthlyPrice },
    { value: 'YEAR' as const, label: 'سنة', price: plan.yearlyPrice },
    ...(plan.customDays
      ? [{ value: 'CUSTOM' as const, label: 'مدة ثابتة', price: plan.customPrice ?? 0 }]
      : []),
  ].filter(({ price }) => price > 0);
}
export function yearlySaving(plan: Plan) {
  return plan.monthlyPrice > 0 && plan.yearlyPrice > 0
    ? Math.max(0, Math.round((1 - plan.yearlyPrice / (plan.monthlyPrice * 12)) * 100))
    : 0;
}
