import type { Plan, PlanLimits } from '@/lib/api/client';

export const PLAN_NAMES: Record<Plan['code'], string> = {
  FREE: 'مجاني',
  PREMIUM: 'بريميوم',
  FAMILY: 'العيلة',
};

const quota = (value: number | null, unit: string, unlimited: string) =>
  value === null ? unlimited : `${value} ${unit}`;

export function planHighlights(limits: PlanLimits): string[] {
  return [
    quota(limits.budgets, 'ميزانيات', 'ميزانيات بلا حد'),
    quota(limits.goals, 'أهداف', 'أهداف بلا حد'),
    quota(limits.holdings, 'أصول استثمار', 'أصول استثمار بلا حد'),
    quota(limits.bankSenders, 'بنك للرسايل', 'كل البنوك والمحافظ'),
    quota(limits.aiQuestionsPerMonth, 'سؤال لناصح في الشهر', 'أسئلة لناصح بلا حد'),
    ...(limits.statementImport ? ['استيراد كشوف الحساب'] : []),
    ...(limits.receiptScan ? ['قراية الإيصالات'] : []),
    ...(limits.exports ? ['تصدير Excel وPDF'] : []),
    ...(limits.familyMembers > 1 ? [`لحد ${limits.familyMembers} أفراد`] : []),
  ];
}
