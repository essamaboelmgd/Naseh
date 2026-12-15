import { formatMoney } from '../../lib/format.js';

type Locale = 'ar' | 'en';

export interface InsightFacts {
  hasIncome: boolean;
  overspent: number;
  emergencyMonths: number | null;
  emergencyTargetMonths: number;
  overBudgets: number;
  behindGoal: string | null;
  obligationsShare: number | null;
  remaining: number;
  daysLeft: number;
}

export interface Insight {
  code: string;
  text: string;
}

const MAX_INSIGHTS = 3;
const FIXED_COSTS_LIMIT_PERCENT = 35;
const LEFTOVER_DAYS = 3;

/** Short, deterministic advice, most urgent first. */
export function insightsFor(facts: InsightFacts, locale: Locale): Insight[] {
  const pick = (ar: string, en: string) => (locale === 'ar' ? ar : en);
  const found: Insight[] = [];

  if (!facts.hasIncome) {
    found.push({
      code: 'NO_INCOME',
      text: pick(
        'سجّل مرتبك أو حدّد دخلك المتوقع علشان الخطة تشتغل',
        'Record your salary or set an expected income so the plan can work',
      ),
    });
  }
  if (facts.overspent > 0) {
    found.push({
      code: 'OVERSPENT',
      text: pick(
        `صرفت ${formatMoney(facts.overspent)} ج.م زيادة عن اللي الخطة سمحت بيه الشهر ده`,
        `You spent ${formatMoney(facts.overspent)} EGP more than the plan allowed this period`,
      ),
    });
  }
  if (facts.emergencyMonths === null || facts.emergencyMonths < facts.emergencyTargetMonths) {
    found.push({
      code: 'EMERGENCY_LOW',
      text: pick(
        `صندوق الطوارئ لسه تحت ${facts.emergencyTargetMonths} شهور مصاريف، كمّله الأول`,
        `Your emergency fund is still under ${facts.emergencyTargetMonths} months of expenses, top it up first`,
      ),
    });
  }
  if (facts.overBudgets > 0) {
    found.push({
      code: 'BUDGETS_OVER',
      text: pick(
        `${facts.overBudgets} ميزانية عدّت حدها`,
        `${facts.overBudgets} budgets went over their limit`,
      ),
    });
  }
  if (facts.behindGoal) {
    found.push({
      code: 'GOAL_BEHIND',
      text: pick(
        `هدف «${facts.behindGoal}» محتاج زيادة في الادخار الشهري علشان يلحق ميعاده`,
        `The goal "${facts.behindGoal}" needs a higher monthly amount to meet its deadline`,
      ),
    });
  }
  if (facts.obligationsShare !== null && facts.obligationsShare > FIXED_COSTS_LIMIT_PERCENT) {
    found.push({
      code: 'OBLIGATIONS_HIGH',
      text: pick(
        `الالتزامات ${facts.obligationsShare}% من دخلك، الأفضل تبقى أقل من ${FIXED_COSTS_LIMIT_PERCENT}%`,
        `Fixed payments take ${facts.obligationsShare}% of your income, better under ${FIXED_COSTS_LIMIT_PERCENT}%`,
      ),
    });
  }
  if (facts.remaining > 0 && facts.daysLeft <= LEFTOVER_DAYS) {
    found.push({
      code: 'LEFTOVER',
      text: pick(
        `فاضل ${formatMoney(facts.remaining)} ج.م قبل آخر الشهر، حوّلهم لهدف`,
        `${formatMoney(facts.remaining)} EGP is left before the period ends, move it to a goal`,
      ),
    });
  }
  return found.slice(0, MAX_INSIGHTS);
}
