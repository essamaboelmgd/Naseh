import type { OrderTerm, Plan, PromoCode } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';
import { FREE_PLAN } from '../subscriptions/plans.js';

export const MONTH_DAYS = 30;
export const YEAR_DAYS = 365;

type Priced = Pick<
  Plan,
  'code' | 'active' | 'monthlyPrice' | 'yearlyPrice' | 'customDays' | 'customPrice'
>;

function offerOf(plan: Priced, term: OrderTerm) {
  if (term === 'MONTH') return { price: plan.monthlyPrice, days: MONTH_DAYS };
  if (term === 'YEAR') return { price: plan.yearlyPrice, days: YEAR_DAYS };
  return { price: plan.customPrice ?? 0, days: plan.customDays ?? 0 };
}

/** The list price and length of a plan, refusing anything the plans page would not show. */
export function priceOf(plan: Priced | null, term: OrderTerm) {
  const offer = plan ? offerOf(plan, term) : null;
  if (!plan?.active || plan.code === FREE_PLAN || !offer || offer.price <= 0 || offer.days <= 0)
    throw new AppError('VALIDATION_FAILED', 'This plan is not sold for that length', {
      field: 'term',
    });
  return offer;
}

/** Rounded down, so a discount never takes off more than its percentage. */
export function discountOf(promo: Pick<PromoCode, 'kind' | 'value'>, price: number) {
  const discount =
    promo.kind === 'DISCOUNT_PERCENT' ? Math.floor((price * promo.value) / 100) : promo.value;
  return Math.min(price, discount);
}
