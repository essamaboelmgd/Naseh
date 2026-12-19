import type { PriceAlert } from '@/lib/api/client';
import { formatAmount } from '@/lib/format';

export const alertTitle = (alert: Pick<PriceAlert, 'kind' | 'symbol' | 'name'>) => {
  if (alert.kind === 'GOLD') {
    return alert.symbol === 'POUND' ? 'جنيه دهب' : `دهب عيار ${alert.symbol}`;
  }
  return alert.name ?? alert.symbol;
};

export const directionPhrase = (direction: PriceAlert['direction']) =>
  direction === 'BELOW' ? 'نزل تحت' : 'طلع فوق';

/** "نبهني لو نزل تحت 78". */
export const alertSentence = (alert: Pick<PriceAlert, 'direction' | 'target'>) =>
  `نبهني لو ${directionPhrase(alert.direction)} ${formatAmount(alert.target)}`;

export const STATUS_LABEL: Record<PriceAlert['status'], string> = {
  ACTIVE: 'شغال',
  PAUSED: 'واقف',
  TRIGGERED: 'اتحقق',
};
