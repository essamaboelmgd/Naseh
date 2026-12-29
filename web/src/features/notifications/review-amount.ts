import type { DailyReview } from './notifications-api';

type ReviewItem = DailyReview['transactions'][number];

export function reviewAmount(item: Pick<ReviewItem, 'type' | 'amount'>) {
  if (item.type === 'TRANSFER') return item.amount;
  return item.type === 'EXPENSE' || item.type === 'DEBT_OUT' ? -item.amount : item.amount;
}
