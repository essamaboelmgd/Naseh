import type { Plan, PlanLimits } from '@/lib/api/client';

export const PLAN_NAMES: Record<Plan['code'], string> = {
  FREE: 'مجاني',
  PREMIUM: 'بريميوم',
  FAMILY: 'العيلة',
};

const quota = (value: number | null, unit: string, unlimited: string, tr: (text: string) => string) =>
  value === null ? tr(unlimited) : `${value} ${tr(unit)}`;

export function planHighlights(limits: PlanLimits, tr: (text: string) => string = (text) => text): string[] {
  return [
    quota(limits.budgets, 'ميزانيات', 'ميزانيات بلا حد', tr),
    quota(limits.goals, 'أهداف', 'أهداف بلا حد', tr),
    quota(limits.holdings, 'أصول استثمار', 'أصول استثمار بلا حد', tr),
    quota(limits.bankSenders, 'بنك للرسايل', 'كل البنوك والمحافظ', tr),
    ...(limits.aiQuestionsPerMonth === 0 ? [] : [quota(limits.aiQuestionsPerMonth, 'سؤال لناصح في الشهر', 'أسئلة لناصح بلا حد', tr)]),
    ...(limits.statementImport ? [tr('استيراد كشوف الحساب')] : []),
    ...(limits.receiptScan ? [tr('قراية الإيصالات')] : []),
    ...(limits.exports ? [tr('تصدير Excel وPDF')] : []),
    ...(limits.familyMembers === null ? [tr('العيلة بلا حد')] : limits.familyMembers > 1 ? [`${tr('لحد')} ${limits.familyMembers} ${tr('أفراد')}`] : []),
  ];
}
