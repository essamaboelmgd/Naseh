import { addLocalDays, dateKey } from '../../lib/period.js';
import type { DashboardService } from '../dashboard/dashboard.service.js';

type Overview = Awaited<ReturnType<DashboardService['overview']>>;

const STATUS_MEANING = {
  OK: 'within the daily allowance',
  TODAY_USED: "today's allowance is used up",
  OVER: 'spending is over the plan',
  NO_INCOME: 'no income recorded for this period yet',
} as const;

const toMajor = (minor: number) => minor / 100;
/** Daily amounts read better as whole pounds; rounding down never overstates what is safe. */
const wholeMajor = (minor: number) => Math.floor(minor / 100);

/**
 * What the model reads when answering: amounts already in major units (pounds for EGP),
 * the period as inclusive local dates, and where the money went. Proposals still use
 * minor units, so the two never share a field.
 */
export function providerSummary(overview: Overview) {
  const { safeToSpend } = overview;
  return {
    currency: overview.currency,
    from: dateKey(new Date(overview.period.start)),
    to: dateKey(addLocalDays(new Date(overview.period.end), -1)),
    income: toMajor(overview.income.total),
    spending: toMajor(overview.spending.total),
    net: toMajor(overview.net.total),
    previousSpending: toMajor(overview.spending.previous),
    availableToday: wholeMajor(safeToSpend.availableToday),
    dailyAllowance: wholeMajor(safeToSpend.dailyAllowance),
    safeToSpend: STATUS_MEANING[safeToSpend.status],
    topCategories: overview.topCategories.map((row) => ({
      name: row.category.name,
      spent: toMajor(row.total),
      sharePercent: Math.round(row.share),
    })),
  };
}

export type ProviderSummary = ReturnType<typeof providerSummary>;
